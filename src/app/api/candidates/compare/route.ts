import { NextResponse } from 'next/server';
import { chatJson } from '@/lib/ai';
import { prisma } from '@/lib/prisma';

interface Verdict {
  winner?: string;
  verdict?: string;
}

const COMPARE_PROMPT = `You are a strict technical recruiter comparing two candidates.
Return ONLY a JSON object: {"winner": "a" | "b" | "tie", "verdict": string}
- winner: who is the stronger hire overall. Use "tie" only when truly even.
- verdict: 3-4 factual sentences. Cite concrete skills, experience, AI scores, strengths, and gaps from the data. Never invent facts.
- If the candidates applied for different jobs, judge each against their own role, then compare overall quality.`;

const COMPARE_FOR_ROLE_PROMPT = `You are a strict technical recruiter comparing two candidates for ONE specific role.
Return ONLY a JSON object: {"winner": "a" | "b" | "tie", "verdict": string}
- Judge BOTH candidates against the ROLE below — ignore which job they originally applied for.
- winner: who fits this role better. Use "tie" only when truly even.
- verdict: 3-4 factual sentences. Cite concrete skills, experience, strengths, and gaps that matter for this role. Never invent facts.`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function profile(candidate: {
  name: string | null;
  fileName: string;
  job: { title: string };
  score: number | null;
  yearsExp: number | null;
  education: string | null;
  skills: string[];
  strengths: string[];
  gaps: string[];
  summary: string | null;
}) {
  return [
    `Name: ${candidate.name || candidate.fileName}`,
    `Applied for: ${candidate.job.title}`,
    `AI score: ${candidate.score ?? 'not scored'}`,
    `Experience: ${candidate.yearsExp !== null ? `${candidate.yearsExp} years` : 'not listed'}`,
    `Education: ${candidate.education || 'not listed'}`,
    `Skills: ${candidate.skills.join(', ') || 'none listed'}`,
    `Strengths: ${candidate.strengths.join('; ') || 'none'}`,
    `Gaps: ${candidate.gaps.join('; ') || 'none'}`,
    `Summary: ${candidate.summary || 'none'}`,
  ].join('\n');
}

/** AI verdict for a side-by-side comparison of two candidates. */
export async function POST(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  if (!isRecord(body) || !Array.isArray(body.ids) || body.ids.length !== 2) {
    return NextResponse.json({ error: 'Send exactly two candidate ids.' }, { status: 400 });
  }
  const [firstId, secondId] = body.ids;
  if (typeof firstId !== 'string' || typeof secondId !== 'string' || firstId === secondId) {
    return NextResponse.json({ error: 'Choose two different candidates.' }, { status: 400 });
  }

  const candidates = await prisma.candidate.findMany({
    where: { id: { in: [firstId, secondId] } },
    include: { job: { select: { title: true } } },
  });
  const candidateA = candidates.find((candidate) => candidate.id === firstId);
  const candidateB = candidates.find((candidate) => candidate.id === secondId);
  if (!candidateA || !candidateB) {
    return NextResponse.json({ error: 'One or both candidates were not found.' }, { status: 404 });
  }

  // Optional: judge both against one chosen role instead of their applied roles.
  let roleJob: { title: string; description: string; requirements: string | null } | null = null;
  if ('roleJobId' in body && body.roleJobId !== undefined && body.roleJobId !== null) {
    if (typeof body.roleJobId !== 'string') {
      return NextResponse.json({ error: 'roleJobId must be a string.' }, { status: 400 });
    }
    roleJob = await prisma.job.findUnique({
      where: { id: body.roleJobId },
      select: { title: true, description: true, requirements: true },
    });
    if (!roleJob) return NextResponse.json({ error: 'Role not found.' }, { status: 404 });
  }

  const prompt = roleJob ? COMPARE_FOR_ROLE_PROMPT : COMPARE_PROMPT;
  const roleBlock = roleJob
    ? `ROLE: ${roleJob.title}\n${roleJob.description}\nREQUIREMENTS: ${roleJob.requirements ?? 'n/a'}\n\n`
    : '';
  const result = await chatJson<Verdict>(
    prompt,
    `${roleBlock}CANDIDATE A\n${profile(candidateA)}\n\nCANDIDATE B\n${profile(candidateB)}`,
    600,
  );
  if (!result || typeof result.verdict !== 'string' || !result.verdict.trim()) {
    return NextResponse.json({ error: 'AI returned an unusable verdict — try again.' }, { status: 502 });
  }

  const winnerId = result.winner === 'a' ? candidateA.id : result.winner === 'b' ? candidateB.id : null;
  return NextResponse.json({ verdict: result.verdict.trim().slice(0, 2000), winnerId });
}
