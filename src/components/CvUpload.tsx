'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

interface UploadResult {
  file: string;
  ok: boolean;
  error?: string;
}

export function CvUpload({ jobId }: { jobId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  async function upload() {
    const files = inputRef.current?.files;
    if (!files?.length) return;
    const form = new FormData();
    for (const f of files) form.append('files', f);
    setBusy(true);
    setResults([]);
    try {
      const res = await fetch(`/api/jobs/${jobId}/candidates`, { method: 'POST', body: form });
      const data = await res.json();
      setResults(data.results ?? []);
      if (inputRef.current) inputRef.current.value = '';
      router.refresh(); // new candidates appear in the ranked table
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="upload-wrap">
      <input ref={inputRef} className="file-input" type="file" accept="application/pdf" multiple />
      <button className="primary-button compact" onClick={upload} disabled={busy}>
        {busy ? 'Processing PDFs…' : 'Upload CVs'}
      </button>
      {results.map((r) => (
        <p key={r.file} className="muted">
          {r.ok ? '✅' : '❌'} {r.file} {r.error && `— ${r.error}`}
        </p>
      ))}
    </div>
  );
}
