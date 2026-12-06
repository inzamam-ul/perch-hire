import { prisma } from '@/lib/prisma';
import { embed, toVectorLiteral } from '@/lib/ai';

export interface CandidateSearchResult {
  id: string;
  jobId: string;
  jobTitle: string;
  name: string | null;
  fileName: string;
  skills: string[];
  yearsExp: number | null;
  score: number | null;
  status: string;
  similarity: number;
  matchType: 'semantic' | 'keyword';
}

interface SearchRow extends CandidateSearchResult {}

export class CandidateSearchError extends Error {
  constructor(readonly stage: 'embedding' | 'database', options?: ErrorOptions) {
    super(stage === 'embedding' ? 'Candidate search embeddings are unavailable' : 'Candidate search failed', options);
    this.name = 'CandidateSearchError';
  }
}

export async function searchCandidates(query: string) {
  let vector: string;
  try {
    vector = toVectorLiteral(await embed(query));
  } catch (error) {
    throw new CandidateSearchError('embedding', { cause: error });
  }

  try {
    const [semanticResults, keywordResults] = await Promise.all([
      prisma.$queryRaw<SearchRow[]>`
        SELECT c.id, c."jobId", j.title AS "jobTitle", c.name, c."fileName",
               c.skills, c."yearsExp", c.score, c.status,
               (1 - (c.embedding <=> ${vector}::vector))::float8 AS similarity,
               'semantic'::text AS "matchType"
        FROM "Candidate" c
        JOIN "Job" j ON j.id = c."jobId"
        WHERE c.embedding IS NOT NULL
        ORDER BY c.embedding <=> ${vector}::vector
        LIMIT 30
      `,
      prisma.$queryRaw<SearchRow[]>`
        SELECT c.id, c."jobId", j.title AS "jobTitle", c.name, c."fileName",
               c.skills, c."yearsExp", c.score, c.status,
               ts_rank_cd(
                 to_tsvector('english', coalesce(c.name, '') || ' ' || c."fileName" || ' ' || c."rawText"),
                 plainto_tsquery('english', ${query})
               )::float8 AS similarity,
               'keyword'::text AS "matchType"
        FROM "Candidate" c
        JOIN "Job" j ON j.id = c."jobId"
        WHERE c.embedding IS NULL
          AND to_tsvector('english', coalesce(c.name, '') || ' ' || c."fileName" || ' ' || c."rawText")
              @@ plainto_tsquery('english', ${query})
        ORDER BY similarity DESC
        LIMIT 10
      `,
    ]);

    return {
      results: [...semanticResults, ...keywordResults],
      notice: keywordResults.length
        ? 'Some CVs matched by keywords because they do not have semantic search embeddings yet.'
        : null,
    };
  } catch (error) {
    throw new CandidateSearchError('database', { cause: error });
  }
}
