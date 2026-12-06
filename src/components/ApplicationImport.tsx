'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface Application {
  id: string;
  name: string;
  email: string;
  fileName: string;
  createdAt: string;
}

interface ImportResult {
  id: string;
  ok: boolean;
  name: string;
  error?: string;
}

export function ApplicationImport({ jobId, applications }: { jobId: string; applications: Application[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);

  const allSelected = applications.length > 0 && selected.length === applications.length;

  function toggleAll() {
    setSelected(allSelected ? [] : applications.map((application) => application.id));
  }

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function importApplications(ids: string[]) {
    if (!ids.length || busy) return;
    setBusy(true);
    setResults([]);
    const completed: ImportResult[] = [];
    try {
      for (let index = 0; index < ids.length; index += 10) {
        const response = await fetch(`/api/jobs/${jobId}/applications/import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ applicationIds: ids.slice(index, index + 10) }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not import applications');
        completed.push(...(data.results ?? []));
        setResults([...completed]);
      }
      setSelected([]);
    } catch (err) {
      setResults((current) => [...current, { id: 'error', ok: false, name: 'Import failed', error: (err as Error).message }]);
    } finally {
      setBusy(false);
      if (completed.some((result) => result.ok)) router.refresh();
    }
  }

  return (
    <section className="panel applications-panel">
      <div className="panel-heading">
        <div><p className="eyebrow">Applications</p><h2>Applicant inbox <span className="count">{applications.length}</span></h2></div>
        {applications.length > 0 && (
          <div className="import-actions">
            <button className="secondary-button" onClick={toggleAll} disabled={busy}>{allSelected ? 'Deselect all' : 'Select all'}</button>
            <button className="primary-button compact" onClick={() => importApplications(selected)} disabled={busy || selected.length === 0}>
              {busy ? 'Importing…' : `Import selected${selected.length ? ` (${selected.length})` : ''}`}
            </button>
          </div>
        )}
      </div>
      {applications.length === 0 ? (
        <div className="empty-state applicant-empty"><div className="empty-icon">✉</div><strong>No new applications</strong><p>Share the applicant page to receive CVs for this role.</p></div>
      ) : (
        <div className="application-list">
          {applications.map((application) => (
            <label className="application-row" key={application.id}>
              <input type="checkbox" checked={selected.includes(application.id)} onChange={() => toggle(application.id)} disabled={busy} />
              <span className="candidate-avatar">{application.name.charAt(0).toUpperCase()}</span>
              <span className="application-person"><strong>{application.name}</strong><small>{application.email} · {application.fileName}</small></span>
              <span className="application-date">{new Date(application.createdAt).toLocaleDateString()}</span>
              <button type="button" className="text-button" onClick={(event) => { event.preventDefault(); void importApplications([application.id]); }} disabled={busy}>Import</button>
            </label>
          ))}
        </div>
      )}
      {results.length > 0 && <div className="import-results" role="status">{results.map((result) => <p key={result.id} className={result.ok ? 'import-success' : 'import-failure'}>{result.ok ? '✓' : '⚠'} {result.name}{result.error ? ` — ${result.error}` : ' added to shortlist'}</p>)}</div>}
    </section>
  );
}
