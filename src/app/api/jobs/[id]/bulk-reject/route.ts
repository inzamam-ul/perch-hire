import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { CandidateActivityType, CandidateStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { writeRejectionEmail } from '@/lib/rejection-email';

const MAX_BULK_REJECT = 15;

/**
 * One-click polite rejection: every candidate on this job still marked NEW
 * (optionally only those scoring below maxScore) gets an AI-written rejection
 * email, then moves to REJECTED with an activity record. Candidates without
 * an email address are skipped and reported, never silently rejected.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let maxScore: number | null = null;
  const rawBody = await req.text();
  if (rawBody) {
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
    }
    if (body && typeof body === 'object' && 'maxScore' in body) {
      const value = (body as Record<string, unknown>).maxScore;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return NextResponse.json({ error: 'maxScore must be a number between 0 and 100' }, { status: 400 });
      }
      maxScore = Math.max(0, Math.min(100, Math.round(value)));
    }
  }

  const job = await prisma.job.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return NextResponse.json(
      { error: 'Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in .env.' },
      { status: 503 },
    );
  }

  const skippedNoEmail = await prisma.candidate.count({
    where: {
      jobId: id,
      status: CandidateStatus.NEW,
      email: null,
      ...(maxScore !== null ? { score: { lt: maxScore } } : {}),
    },
  });
  const targets = await prisma.candidate.findMany({
    where: {
      jobId: id,
      status: CandidateStatus.NEW,
      email: { not: null },
      ...(maxScore !== null ? { score: { lt: maxScore } } : {}),
    },
    orderBy: [{ score: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    take: MAX_BULK_REJECT,
    select: { id: true, name: true, fileName: true, email: true, gaps: true, score: true },
  });

  const resend = new Resend(apiKey);
  const results: Array<{ candidateId: string; ok: boolean; reason?: string }> = [];
  for (const target of targets) {
    const email = await writeRejectionEmail({ candidateName: target.name, jobTitle: job.title, gaps: target.gaps });
    try {
      const sent = await resend.emails.send({ from, to: target.email!, subject: email.subject, text: email.body });
      if (sent.error) throw new Error(sent.error.message);
    } catch (error) {
      console.error(`bulk rejection email failed for candidate ${target.id}:`, error instanceof Error ? error.message : error);
      results.push({ candidateId: target.id, ok: false, reason: 'delivery_failed' });
      continue;
    }

    await prisma.$transaction([
      prisma.candidate.update({ where: { id: target.id }, data: { status: CandidateStatus.REJECTED } }),
      prisma.candidateActivity.create({
        data: {
          candidateId: target.id,
          type: CandidateActivityType.REJECTION_EMAIL_SENT,
          fromStatus: CandidateStatus.NEW,
          toStatus: CandidateStatus.REJECTED,
          recipient: target.email,
          subject: email.subject,
          body: email.body,
        },
      }),
    ]);
    results.push({ candidateId: target.id, ok: true });
  }

  const remaining = await prisma.candidate.count({ where: { jobId: id, status: CandidateStatus.NEW } });
  return NextResponse.json({
    jobTitle: job.title,
    rejected: results.filter((result) => result.ok).length,
    failed: results.filter((result) => !result.ok).length,
    skippedNoEmail,
    remaining,
    results,
  });
}
