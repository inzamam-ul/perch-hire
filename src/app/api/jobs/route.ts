import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { candidates: true } } },
  });
  return NextResponse.json(jobs);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.title?.trim() || !body?.description?.trim()) {
    return NextResponse.json({ error: 'title and description are required' }, { status: 400 });
  }
  const job = await prisma.job.create({
    data: {
      title: String(body.title).trim(),
      description: String(body.description).trim(),
      requirements: body.requirements ? String(body.requirements).trim() : null,
    },
  });
  return NextResponse.json(job, { status: 201 });
}
