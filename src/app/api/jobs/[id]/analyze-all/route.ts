import { NextResponse } from 'next/server';
import { analyzeCandidate } from '@/lib/analysis';
import { prisma } from '@/lib/prisma';

const MAX_BULK_ANALYZE = 25;

/** Score every unscored candidate on a job (sequential — keeps local LLMs responsive). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await prisma.job.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  const unscored = await prisma.candidate.findMany({
    where: { jobId: id, score: null },
    orderBy: { createdAt: 'asc' },
    take: MAX_BULK_ANALYZE,
    select: { id: true },
  });

  const results: Array<{ candidateId: string; ok: boolean; score?: number; reason?: string }> = [];
  for (const candidate of unscored) {
    const outcome = await analyzeCandidate(candidate.id);
    results.push(
      outcome.ok
        ? { candidateId: candidate.id, ok: true, score: outcome.candidate.score ?? undefined }
        : { candidateId: candidate.id, ok: false, reason: outcome.reason },
    );
  }

  const scored = results.filter((result) => result.ok).length;
  const remaining = await prisma.candidate.count({ where: { jobId: id, score: null } });
  return NextResponse.json({
    jobTitle: job.title,
    requested: unscored.length,
    scored,
    failed: results.length - scored,
    remaining,
    results,
  });
}
