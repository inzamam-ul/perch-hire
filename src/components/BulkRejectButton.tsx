'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function BulkRejectButton({ jobId, newCount, emailConfigured }: { jobId: string; newCount: number; emailConfigured: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function rejectAll() {
    if (busy || newCount === 0) return;
    const confirmed = window.confirm(
      `Send polite AI-written rejection emails to up to ${Math.min(newCount, 15)} candidate${newCount === 1 ? '' : 's'} still marked "New"? Their stage changes to Rejected. This cannot be undone.`,
    );
    if (!confirmed) return;

    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`/api/jobs/${jobId}/bulk-reject`, { method: 'POST' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Bulk rejection failed (${response.status})`);
      const rejected = typeof data?.rejected === 'number' ? data.rejected : 0;
      const failed = typeof data?.failed === 'number' ? data.failed : 0;
      const skipped = typeof data?.skippedNoEmail === 'number' ? data.skippedNoEmail : 0;
      setNotice(
        rejected === 0 && failed === 0
          ? 'No candidates with an email address are waiting in "New".'
          : [
              `Rejected + emailed ${rejected}`,
              failed ? `${failed} delivery failed` : '',
              skipped ? `${skipped} skipped (no email)` : '',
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
        className="secondary-button danger"
        onClick={() => void rejectAll()}
        disabled={busy || newCount === 0 || !emailConfigured}
        title={
          !emailConfigured
            ? 'Configure RESEND_API_KEY and EMAIL_FROM in .env first'
            : newCount === 0
              ? 'No candidates are in the New stage'
              : `Reject ${newCount} candidate${newCount === 1 ? '' : 's'} still in New with a polite AI-written email`
        }
      >
        {busy ? 'Rejecting…' : `Reject new + email${newCount ? ` (${newCount})` : ''}`}
      </button>
      {notice && <small className="score-all-note" role="status">{notice}</small>}
    </div>
  );
}
