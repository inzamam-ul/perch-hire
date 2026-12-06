import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { extractPdfText } from '@/lib/pdf';
import { uploadCv } from '@/lib/storage';
import { embed, toVectorLiteral } from '@/lib/ai';
import { extractCvProfile } from '@/lib/cv-profile';

/**
 * Upload pipeline per CV:
 * PDF → text (pdf-parse) → S3/MinIO → AI structured extraction →
 * embedding (pgvector) → Candidate row. Files are independent — one bad
 * PDF doesn't fail the batch.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: jobId } = await params;
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  const form = await req.formData();
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: 'no files uploaded' }, { status: 400 });

  const results: { file: string; ok: boolean; candidateId?: string; error?: string }[] = [];

  for (const file of files) {
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const text = await extractPdfText(buffer);
      if (text.length < 100) throw new Error('could not extract enough text (scanned/image PDF?)');

      const fileKey = `${jobId}/${randomUUID()}.pdf`;
      await uploadCv(fileKey, buffer);

      const profile = await extractCvProfile(text);

      const candidate = await prisma.candidate.create({
        data: {
          jobId,
          fileName: file.name,
          fileKey,
          rawText: text,
          name: profile.name ?? null,
          email: profile.email ?? null,
          skills: Array.isArray(profile.skills) ? profile.skills.map(String).slice(0, 12) : [],
          yearsExp: typeof profile.yearsExp === 'number' ? profile.yearsExp : null,
          education: profile.education ?? null,
        },
      });

      // Embedding is an Unsupported Prisma field → set it with raw SQL
      // (same pattern as DocMind's pgvector writes).
      try {
        const vector = toVectorLiteral(await embed(text));
        await prisma.$executeRaw`UPDATE "Candidate" SET embedding = ${vector}::vector WHERE id = ${candidate.id}`;
      } catch (err) {
        // Search degrades gracefully — candidate exists without an embedding.
        console.warn(`embedding failed for ${file.name}:`, (err as Error).message);
      }

      results.push({ file: file.name, ok: true, candidateId: candidate.id });
    } catch (err) {
      results.push({ file: file.name, ok: false, error: (err as Error).message });
    }
  }

  return NextResponse.json({ results }, { status: 207 });
}
