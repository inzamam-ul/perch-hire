import { NextResponse } from 'next/server';
import { findDuplicateCandidates } from '@/lib/duplicates';
import { prisma } from '@/lib/prisma';

/** List likely duplicates of a candidate (same email and/or ≥92% similar CV). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({ where: { id }, select: { id: true } });
  if (!candidate) return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });

  const duplicates = await findDuplicateCandidates(id);
  return NextResponse.json({ duplicates });
}
