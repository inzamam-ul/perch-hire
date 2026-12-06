import { NextResponse } from 'next/server';
import { CandidateSearchError, searchCandidates } from '@/lib/candidate-search';

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams.get('q')?.trim();
  if (!query) return NextResponse.json({ error: 'Enter recruiter requirements to search CVs' }, { status: 400 });
  if (query.length > 1000) return NextResponse.json({ error: 'Search requirements must be 1,000 characters or fewer' }, { status: 400 });

  try {
    const result = await searchCandidates(query);
    return NextResponse.json({ query, ...result });
  } catch (error) {
    if (error instanceof CandidateSearchError && error.stage === 'embedding') {
      console.error('global candidate search embedding failed:', (error.cause as Error)?.message);
      return NextResponse.json(
        { error: 'Search embeddings are unavailable. Check AI_BASE_URL, EMBED_MODEL, and the provider API key.' },
        { status: 502 },
      );
    }
    const cause = error instanceof CandidateSearchError && error.cause instanceof Error
      ? error.cause.message
      : (error as Error).message;
    console.error('global candidate search query failed:', cause);
    return NextResponse.json({ error: 'Could not search CVs. Please try again.' }, { status: 500 });
  }
}
