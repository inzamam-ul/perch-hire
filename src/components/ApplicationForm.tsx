'use client';

import { useState } from 'react';

export function ApplicationForm({ jobId }: { jobId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/jobs/${jobId}/apply`, {
        method: 'POST',
        body: new FormData(form),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data.error || 'Could not submit application');
      setSubmitted(true);
      form.reset();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="application-success" role="status">
        <span>✓</span>
        <h2>Application received</h2>
        <p>Thank you for applying. The recruiting team will review your application.</p>
      </div>
    );
  }

  return (
    <form className="application-form" onSubmit={onSubmit}>
      <label><span>Full name</span><input name="name" autoComplete="name" required maxLength={120} placeholder="Your name" /></label>
      <label><span>Email address</span><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
      <label><span>Resume / CV <em>PDF · up to 10 MB</em></span><input className="application-file" name="cv" type="file" accept="application/pdf,.pdf" required /></label>
      <label className="consent-label"><input name="consent" type="checkbox" value="true" required /><span>I agree that my CV and contact details may be used to review my application for this role.</span></label>
      {error && <p className="error-message application-error" role="alert">{error}</p>}
      <button className="primary-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'} {!busy && <span aria-hidden="true">→</span>}</button>
    </form>
  );
}
