import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { embed, toVectorLiteral } from '@/lib/ai';
import { extractCvProfile } from '@/lib/cv-profile';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: jobId } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || !('applicationIds' in body) || !Array.isArray(body.applicationIds)) {
    return NextResponse.json({ error: 'Select at least one application to import' }, { status: 400 });
  }
  const applicationIds = body.applicationIds;
  if (!applicationIds.length || applicationIds.length > 10 || applicationIds.some((id) => typeof id !== 'string')) {
    return NextResponse.json({ error: 'Select between 1 and 10 applications per batch' }, { status: 400 });
  }
  const job = await prisma.job.findUnique({ where: { id: jobId }, select: { id: true } });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  const results: { id: string; ok: boolean; name: string; error?: string }[] = [];
  for (const applicationId of applicationIds as string[]) {
    try {
      const application = await prisma.jobApplication.findFirst({
        where: { id: applicationId, jobId, candidate: null },
      });
      if (!application) throw new Error('Application not found or already imported');

      const profile = await extractCvProfile(application.rawText);
      const candidate = await prisma.candidate.create({
        data: {
          jobId,
          applicationId: application.id,
          fileName: application.fileName,
          fileKey: application.fileKey,
          rawText: application.rawText,
          name: profile.name?.trim() || application.name,
          email: application.email,
          skills: Array.isArray(profile.skills) ? profile.skills.map(String).slice(0, 12) : [],
          yearsExp: typeof profile.yearsExp === 'number' ? profile.yearsExp : null,
          education: profile.education ?? null,
        },
      });

      try {
        const vector = toVectorLiteral(await embed(application.rawText));
        await prisma.$executeRaw`UPDATE "Candidate" SET embedding = ${vector}::vector WHERE id = ${candidate.id}`;
      } catch (err) {
        console.warn(`embedding failed for application ${application.id}:`, (err as Error).message);
      }

      results.push({ id: application.id, ok: true, name: application.name });
    } catch (err) {
      results.push({
        id: applicationId,
        ok: false,
        name: applicationId,
        error: (err as Error).message,
      });
    }
  }

  return NextResponse.json({ results }, { status: 207 });
}
