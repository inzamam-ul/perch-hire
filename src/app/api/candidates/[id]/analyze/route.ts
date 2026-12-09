import { NextResponse } from 'next/server';
import { analyzeCandidate } from '@/lib/analysis';

/** Score one candidate against their job description (0–100 + reasoning). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await analyzeCandidate(id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason === 'not_found' ? 'Candidate not found' : 'AI returned unusable output — try again' },
      { status: result.reason === 'not_found' ? 404 : 502 },
    );
  }
  return NextResponse.json(result.candidate);
}
