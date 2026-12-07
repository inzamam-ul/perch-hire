import { NextResponse } from 'next/server';
import { CandidateActivityType } from '@/generated/prisma/enums';
import { isCandidateStatus } from '@/lib/candidate-status';
import { prisma } from '@/lib/prisma';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || !('status' in body) || !isCandidateStatus(body.status)) {
    return NextResponse.json({ error: 'Choose a valid candidate stage' }, { status: 400 });
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!candidate) return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
  if (candidate.status === body.status) return NextResponse.json({ status: candidate.status, activity: null });

  const [, activity] = await prisma.$transaction([
    prisma.candidate.update({ where: { id }, data: { status: body.status } }),
    prisma.candidateActivity.create({
      data: {
        candidateId: id,
        type: CandidateActivityType.STATUS_CHANGED,
        fromStatus: candidate.status,
        toStatus: body.status,
      },
    }),
  ]);
  return NextResponse.json({ status: body.status, activity });
}
