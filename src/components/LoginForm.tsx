'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  demoEmail: string;
  demoPassword: string;
  callbackUrl: string;
}

export function LoginForm({ demoEmail, demoPassword, callbackUrl }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Sign in failed (${response.status})`);
      router.replace(callbackUrl);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="login-form" onSubmit={submit}>
        <label>
          <span>Email address</span>
          <input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.currentTarget.value)} placeholder="you@company.com" />
        </label>
        <label>
          <span>Password</span>
          <input type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={(event) => setPassword(event.currentTarget.value)} placeholder="Enter your password" />
        </label>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="primary-button login-submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <section className="demo-login-box" aria-label="Demo account credentials">
        <div className="demo-login-heading"><span>DEMO ACCOUNT</span><strong>Try the recruiter workspace</strong></div>
        <dl>
          <div><dt>Email</dt><dd>{demoEmail}</dd></div>
          <div><dt>Password</dt><dd>{demoPassword}</dd></div>
        </dl>
        <button
          type="button"
          className="text-button demo-fill-button"
          onClick={() => { setEmail(demoEmail); setPassword(demoPassword); setError(''); }}
        >
          Fill demo credentials
        </button>
      </section>
    </>
  );
}
