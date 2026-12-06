'use client';

import { useState } from 'react';
import Link from 'next/link';

interface SearchResult {
  id: string;
  name: string | null;
  fileName: string;
  score: number | null;
  similarity: number;
}

export function SearchBox({ jobId }: { jobId: string }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState('');

  async function search() {
    if (!q.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/jobs/${jobId}/search?q=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `Search failed (${res.status})`);
      if (!Array.isArray(data?.results)) throw new Error('Search returned an invalid response');
      setResults(data.results ?? []);
    } catch (err) {
      setResults(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="search-wrap">
      <div className="search-row">
        <span className="search-icon">⌕</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
          placeholder='Try "someone with AWS and RAG experience"'
        />
        <button className="search-button" onClick={search} disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </div>
      {error && <p className="search-error" role="alert">{error}</p>}
      {results && results.length === 0 && <p className="muted">No matches (embeddings missing?).</p>}
      {results?.map((r) => (
        <div key={r.id} className="row">
          <Link href={`/candidates/${r.id}`}>{r.name || r.fileName}</Link>
          <span className="muted">{(r.similarity * 100).toFixed(0)}% match</span>
        </div>
      ))}
    </div>
  );
}
