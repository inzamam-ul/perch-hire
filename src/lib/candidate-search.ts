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
  let vector: string | null = null;
  try {
    vector = toVectorLiteral(await embed(query));
  } catch (error) {
    console.warn(
      'embedding provider unavailable, falling back to keyword-only candidate search:',
      error instanceof Error ? error.message : error,
    );
  }

  try {
    const semanticPromise = vector
      ? prisma.$queryRaw<SearchRow[]>`
        SELECT c.id, c."jobId", j.title AS "jobTitle", c.name, c."fileName",
               c.skills, c."yearsExp", c.score, c.status,
               (1 - (c.embedding <=> ${vector}::vector))::float8 AS similarity,
               'semantic'::text AS "matchType"
        FROM "Candidate" c
        JOIN "Job" j ON j.id = c."jobId"
        WHERE c.embedding IS NOT NULL
        ORDER BY c.embedding <=> ${vector}::vector
        LIMIT 30
      `
      : Promise.resolve([] as SearchRow[]);

    // When no query vector is available (provider down), keyword matching covers
    // every CV instead of only the unembedded ones.
    const keywordPromise = vector
      ? prisma.$queryRaw<SearchRow[]>`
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
      `
      : prisma.$queryRaw<SearchRow[]>`
        SELECT c.id, c."jobId", j.title AS "jobTitle", c.name, c."fileName",
               c.skills, c."yearsExp", c.score, c.status,
               ts_rank_cd(
                 to_tsvector('english', coalesce(c.name, '') || ' ' || c."fileName" || ' ' || c."rawText"),
                 plainto_tsquery('english', ${query})
               )::float8 AS similarity,
               'keyword'::text AS "matchType"
        FROM "Candidate" c
        JOIN "Job" j ON j.id = c."jobId"
        WHERE to_tsvector('english', coalesce(c.name, '') || ' ' || c."fileName" || ' ' || c."rawText")
            @@ plainto_tsquery('english', ${query})
        ORDER BY similarity DESC
        LIMIT 30
      `;

    const [semanticResults, keywordResults] = await Promise.all([semanticPromise, keywordPromise]);

    const notice = !vector
      ? 'Semantic search is unavailable because the embedding provider is unreachable — showing keyword matches only.'
      : keywordResults.length
        ? 'Some CVs matched by keywords because they do not have semantic search embeddings yet.'
        : null;

    return {
      results: [...semanticResults, ...keywordResults],
      notice,
    };
  } catch (error) {
    throw new CandidateSearchError('database', { cause: error });
  }
}
