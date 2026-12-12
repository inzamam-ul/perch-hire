'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ScoreAllButton({ jobId, unscoredCount }: { jobId: string; unscoredCount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function scoreAll() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`/api/jobs/${jobId}/analyze-all`, { method: 'POST' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Bulk scoring failed (${response.status})`);
      const scored = typeof data?.scored === 'number' ? data.scored : 0;
      const failed = typeof data?.failed === 'number' ? data.failed : 0;
      const remaining = typeof data?.remaining === 'number' ? data.remaining : 0;
      setNotice(
        scored === 0 && failed === 0
          ? 'Every candidate already has a score.'
          : [
              `Scored ${scored} candidate${scored === 1 ? '' : 's'}`,
              failed ? `${failed} failed` : '',
              remaining ? `${remaining} still unscored` : '',
            ].filter(Boolean).join(' · '),
      );
      router.refresh();
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="score-all">
      <button
        type="button"
        className="secondary-button"
        onClick={() => void scoreAll()}
        disabled={busy || unscoredCount === 0}
        title={unscoredCount === 0 ? 'All candidates are already scored' : `Score ${unscoredCount} unscored candidate${unscoredCount === 1 ? '' : 's'} against this job`}
      >
        {busy ? 'Scoring…' : `Score all unscored${unscoredCount ? ` (${unscoredCount})` : ''}`}
      </button>
      {notice && <small className="score-all-note" role="status">{notice}</small>}
    </div>
  );
}
