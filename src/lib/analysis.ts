import { chatJson } from '@/lib/ai';
import { prisma } from '@/lib/prisma';

interface Analysis {
  score?: number;
  summary?: string;
  strengths?: string[];
  gaps?: string[];
}

const ANALYZE_PROMPT = `You are a strict technical recruiter. Score how well the candidate matches the job.
Return ONLY a JSON object: {"score": number, "summary": string, "strengths": string[], "gaps": string[]}
- score: 0-100. Be honest — a weak match scores low.
- summary: 2-3 sentences, factual.
- strengths: up to 5 concrete matches with the job requirements.
- gaps: up to 5 missing or weak points.`;

export interface AnalyzedCandidate {
  id: string;
  score: number | null;
  summary: string | null;
  strengths: string[];
  gaps: string[];
}

export type AnalyzeResult =
  | { ok: true; candidate: AnalyzedCandidate }
  | { ok: false; candidateId: string; reason: 'not_found' | 'ai_output' };

/** Score one candidate against their job description (0–100 + reasoning). */
export async function analyzeCandidate(candidateId: string): Promise<AnalyzeResult> {
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId }, include: { job: true } });
  if (!candidate) return { ok: false, candidateId, reason: 'not_found' };

  const jobText = `JOB: ${candidate.job.title}\n${candidate.job.description}\nREQUIREMENTS: ${candidate.job.requirements ?? 'n/a'}`;
  const result = await chatJson<Analysis>(
    ANALYZE_PROMPT,
    `${jobText}\n\n--- CV ---\n${candidate.rawText.slice(0, 6000)}`,
  );
  if (!result || typeof result.score !== 'number') return { ok: false, candidateId, reason: 'ai_output' };

  const updated = await prisma.candidate.update({
    where: { id: candidateId },
    data: {
      score: Math.max(0, Math.min(100, Math.round(result.score))),
      summary: result.summary ?? null,
      strengths: Array.isArray(result.strengths) ? result.strengths.map(String).slice(0, 5) : [],
      gaps: Array.isArray(result.gaps) ? result.gaps.map(String).slice(0, 5) : [],
    },
    select: { id: true, score: true, summary: true, strengths: true, gaps: true },
  });
  return { ok: true, candidate: updated };
}
