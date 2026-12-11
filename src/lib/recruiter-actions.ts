import { CandidateActivityType, type CandidateStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';

/** Hard cap so one assistant action can never rewrite the whole library. */
export const MAX_BULK_UPDATES = 20;

export interface ComparedCandidate {
  id: string;
  name: string | null;
  fileName: string;
  jobId: string;
  jobTitle: string;
  status: CandidateStatus;
  score: number | null;
  summary: string | null;
  strengths: string[];
  gaps: string[];
  skills: string[];
  yearsExp: number | null;
  education: string | null;
}

/** Load the full AI profile of candidates found by (partial, case-insensitive) name. */
export async function compareCandidatesByName(names: string[]): Promise<{ found: ComparedCandidate[]; missing: string[] }> {
  const found: ComparedCandidate[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    const candidate = await prisma.candidate.findFirst({
      where: { name: { contains: name, mode: 'insensitive' } },
      orderBy: [{ score: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      include: { job: { select: { id: true, title: true } } },
    });
    if (!candidate) {
      missing.push(name);
      continue;
    }
    if (seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    found.push({
      id: candidate.id,
      name: candidate.name,
      fileName: candidate.fileName,
      jobId: candidate.job.id,
      jobTitle: candidate.job.title,
      status: candidate.status,
      score: candidate.score,
      summary: candidate.summary,
      strengths: candidate.strengths,
      gaps: candidate.gaps,
      skills: candidate.skills,
      yearsExp: candidate.yearsExp,
      education: candidate.education,
    });
  }
  return { found, missing };
}

export interface BulkUpdateResult {
  toStatus: CandidateStatus;
  updatedCount: number;
  candidates: Array<{ id: string; name: string | null; fileName: string; fromStatus: CandidateStatus }>;
}

export type BulkUpdateOutcome = BulkUpdateResult | { error: 'job_not_found' | 'needs_filter' };

/**
 * Move a filtered batch of candidates to a new hiring stage.
 * At least one of minScore / jobTitle / candidateNames is required — enforced here
 * as well as by the caller — so updates always stay targeted. Each change writes
 * a STATUS_CHANGED activity row.
 */
export async function bulkUpdateCandidatesStatus(options: {
  status: CandidateStatus;
  minScore: number | null;
  jobTitle: string | null;
  candidateNames: string[];
}): Promise<BulkUpdateOutcome> {
  const { status, minScore, jobTitle, candidateNames } = options;

  if (minScore === null && !jobTitle && candidateNames.length === 0) {
    return { error: 'needs_filter' };
  }

  let jobId: string | null = null;
  if (jobTitle) {
    const job = await prisma.job.findFirst({
      where: { title: { contains: jobTitle, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!job) return { error: 'job_not_found' };
    jobId = job.id;
  }

  const targets = await prisma.candidate.findMany({
    where: {
      status: { not: status },
      ...(minScore !== null ? { score: { gte: minScore } } : {}),
      ...(jobId ? { jobId } : {}),
      ...(candidateNames.length
        ? { OR: candidateNames.map((name) => ({ name: { contains: name, mode: 'insensitive' as const } })) }
        : {}),
    },
    orderBy: [{ score: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
    take: MAX_BULK_UPDATES,
    select: { id: true, name: true, fileName: true, status: true },
  });

  for (const target of targets) {
    await prisma.$transaction([
      prisma.candidate.update({ where: { id: target.id }, data: { status } }),
      prisma.candidateActivity.create({
        data: {
          candidateId: target.id,
          type: CandidateActivityType.STATUS_CHANGED,
          fromStatus: target.status,
          toStatus: status,
        },
      }),
    ]);
  }

  return {
    toStatus: status,
    updatedCount: targets.length,
    candidates: targets.map((target) => ({
      id: target.id,
      name: target.name,
      fileName: target.fileName,
      fromStatus: target.status,
    })),
  };
}
