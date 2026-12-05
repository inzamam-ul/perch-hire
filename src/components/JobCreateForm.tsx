'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function JobCreateForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        form.reset();
        router.refresh(); // re-run the server component → new job appears
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="job-form" onSubmit={onSubmit}>
      <label><span>Job title</span><input name="title" placeholder="e.g. Senior Product Designer" required /></label>
      <label><span>Job description</span><textarea name="description" placeholder="Describe the role, responsibilities, and team..." required /></label>
      <label><span>Requirements <em>Optional</em></span><textarea name="requirements" placeholder="Experience, skills, qualifications..." /></label>
      <button className="primary-button" disabled={busy}><span>{busy ? 'Posting…' : 'Post job'}</span>{!busy && <span aria-hidden="true">→</span>}</button>
    </form>
  );
}
