import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Next.js 16: route params are async — always await them.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      candidates: {
        orderBy: { score: { sort: 'desc', nulls: 'last' } },
        select: {
          id: true, fileName: true, name: true, email: true,
          skills: true, yearsExp: true, score: true, summary: true, createdAt: true,
        },
      },
    },
  });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  return NextResponse.json(job);
}
