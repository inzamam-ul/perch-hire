import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { embed, toVectorLiteral } from '@/lib/ai';

interface SearchRow {
  id: string;
  name: string | null;
  fileName: string;
  score: number | null;
  similarity: number;
}

/** Semantic CV search within one job — pgvector cosine distance (DocMind skill, reused). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: jobId } = await params;
  const q = new URL(req.url).searchParams.get('q')?.trim();
  if (!q) return NextResponse.json({ error: 'q is required' }, { status: 400 });

  let vector: string;
  try {
    vector = toVectorLiteral(await embed(q));
  } catch (err) {
    console.error('candidate search embedding failed:', (err as Error).message);
    return NextResponse.json(
      { error: 'Search embeddings are unavailable. Check AI_BASE_URL, EMBED_MODEL, and the provider API key.' },
      { status: 502 },
    );
  }

  let rows: SearchRow[];
  try {
    rows = await prisma.$queryRaw<SearchRow[]>`
      SELECT id, name, "fileName", score,
             (1 - (embedding <=> ${vector}::vector))::float8 AS similarity
      FROM "Candidate"
      WHERE "jobId" = ${jobId} AND embedding IS NOT NULL
      ORDER BY embedding <=> ${vector}::vector
      LIMIT 10
    `;
  } catch (err) {
    console.error('candidate search query failed:', (err as Error).message);
    return NextResponse.json({ error: 'Could not search candidates. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ query: q, results: rows });
}
