import Link from 'next/link';
import { LoginForm } from '@/components/LoginForm';

const demoEmail = (process.env.DEMO_EMAIL || 'demo@perchhire.local').trim().toLowerCase();
const demoPassword = process.env.DEMO_PASSWORD || 'DemoRecruiter2026!';

function safeCallbackUrl(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/';
  }
  const url = new URL(value, 'http://perch-hire.local');
  return url.origin === 'http://perch-hire.local' ? `${url.pathname}${url.search}${url.hash}` : '/';
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;

  return (
    <div className="public-page login-page">
      <section className="login-card">
        <Link href="/" className="login-brand" aria-label="PerchHire">
          <span className="brand-mark">P</span>
          <span>PerchHire</span>
        </Link>
        <p className="eyebrow">Recruiter workspace</p>
        <h1>Welcome back</h1>
        <p className="login-description">Sign in to manage jobs, review CVs, and move candidates through your hiring pipeline.</p>
        <LoginForm
          demoEmail={demoEmail}
          demoPassword={demoPassword}
          callbackUrl={safeCallbackUrl(params.callbackUrl)}
        />
        <p className="login-public-note">This demo account is shared. Use sample candidate data only.</p>
        <Link href="/careers" className="login-careers-link">Looking for a job? Visit the careers page →</Link>
      </section>
    </div>
  );
}
