import { prisma } from '@/lib/prisma';

export interface DuplicateMatch {
  id: string;
  name: string | null;
  fileName: string;
  email: string | null;
  jobId: string;
  jobTitle: string;
  similarity: number | null;
  reasons: Array<'same_email' | 'similar_cv'>;
}

/** Cosine similarity at or above this is almost certainly the same person’s CV. */
export const EMBEDDING_DUPLICATE_THRESHOLD = 0.92;

interface SimilarRow {
  id: string;
  name: string | null;
  fileName: string;
  email: string | null;
  jobId: string;
  jobTitle: string;
  similarity: number;
}

/**
 * Find likely duplicates of a candidate: identical email address (case-insensitive)
 * and/or a CV whose embedding is ≥ 92% similar. A candidate can match both ways.
 */
export async function findDuplicateCandidates(candidateId: string): Promise<DuplicateMatch[]> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true, email: true },
  });
  if (!candidate) return [];

  const matches = new Map<string, DuplicateMatch>();

  if (candidate.email) {
    const emailMatches = await prisma.candidate.findMany({
      where: { id: { not: candidateId }, email: { equals: candidate.email, mode: 'insensitive' } },
      include: { job: { select: { id: true, title: true } } },
      take: 10,
    });
    for (const match of emailMatches) {
      matches.set(match.id, {
        id: match.id,
        name: match.name,
        fileName: match.fileName,
        email: match.email,
        jobId: match.job.id,
        jobTitle: match.job.title,
        similarity: null,
        reasons: ['same_email'],
      });
    }
  }

  try {
    const vectorRows = await prisma.$queryRaw<Array<{ vec: string | null }>>`
      SELECT embedding::text AS vec FROM "Candidate" WHERE id = ${candidateId}
    `;
    const vector = vectorRows[0]?.vec;
    if (vector) {
      const similar = await prisma.$queryRaw<SimilarRow[]>`
        SELECT c.id, c.name, c."fileName", c.email, c."jobId", j.title AS "jobTitle",
               (1 - (c.embedding <=> ${vector}::vector))::float8 AS similarity
        FROM "Candidate" c
        JOIN "Job" j ON j.id = c."jobId"
        WHERE c.id <> ${candidateId}
          AND c.embedding IS NOT NULL
          AND (1 - (c.embedding <=> ${vector}::vector)) >= ${EMBEDDING_DUPLICATE_THRESHOLD}
        ORDER BY c.embedding <=> ${vector}::vector
        LIMIT 10
      `;
      for (const row of similar) {
        const existing = matches.get(row.id);
        if (existing) {
          existing.similarity = row.similarity;
          if (!existing.reasons.includes('similar_cv')) existing.reasons.push('similar_cv');
        } else {
          matches.set(row.id, { ...row, reasons: ['similar_cv'] });
        }
      }
    }
  } catch (error) {
    // Embedding comparison is best-effort — email matches alone are still useful.
    console.error('duplicate embedding check failed:', error instanceof Error ? error.message : error);
  }

  return [...matches.values()];
}
