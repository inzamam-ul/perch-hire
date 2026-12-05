import Link from 'next/link';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function CareersPage() {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, description: true, requirements: true },
  });

  return (
    <div className="public-page">
      <header className="public-header"><Link href="/careers" className="brand public-brand"><span className="brand-mark">P</span><span>PerchHire</span></Link><span>Careers</span></header>
      <section className="careers-intro"><p className="eyebrow">Find your next opportunity</p><h1>Build what’s next.</h1><p>Explore open roles and share your experience with our team.</p></section>
      <section className="careers-list" aria-label="Open positions">
        {jobs.length === 0 ? <div className="panel empty-state careers-empty"><strong>No open roles right now</strong><p>Please check back later.</p></div> : jobs.map((job) => (
          <Link href={`/apply/${job.id}`} className="panel career-card" key={job.id}>
            <div className="job-avatar">{job.title.charAt(0).toUpperCase()}</div>
            <div><h2>{job.title}</h2><p>{job.description.slice(0, 180)}{job.description.length > 180 ? '…' : ''}</p></div>
            <span className="row-arrow">›</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
