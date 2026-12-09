import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { chatJson } from '@/lib/ai';

const QUESTIONS_PROMPT = `You are a senior technical interviewer.
Given the job and the candidate's CV, write 6 interview questions that probe THIS candidate's fit for THIS job: 2 on their strongest claims (verify depth), 2 on their gaps, 2 situational.
Return ONLY a JSON object: {"questions": string[]}`;

/** Generate tailored interview questions for one candidate (not persisted). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({ where: { id }, include: { job: true } });
  if (!candidate) return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });

  const result = await chatJson<{ questions?: string[] }>(
    QUESTIONS_PROMPT,
    `JOB: ${candidate.job.title}\n${candidate.job.description}\n\n--- CV ---\n${candidate.rawText.slice(0, 5000)}`,
    700,
  );
  if (!result?.questions?.length) {
    return NextResponse.json({ error: 'AI returned unusable output — try again' }, { status: 502 });
  }
  return NextResponse.json({ questions: result.questions.map(String).slice(0, 6) });
}
