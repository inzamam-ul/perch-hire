import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { JobCreateForm } from '@/components/JobCreateForm';

// Server component: queries the DB directly — no API round-trip needed.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { candidates: true } } },
  });
  const candidateCount = jobs.reduce((total, job) => total + job._count.candidates, 0);

  return (
    <div className="page">
      <header className="page-header">
        <div><p className="eyebrow">Recruiting workspace</p><h1>Overview</h1></div>
      </header>
      <section className="metric-grid" aria-label="Recruiting summary">
        <article className="metric-card"><div className="metric-icon violet">▤</div><div><span>Open roles</span><strong>{jobs.length}</strong></div></article>
        <article className="metric-card"><div className="metric-icon blue">◎</div><div><span>Total candidates</span><strong>{candidateCount}</strong></div></article>
        <article className="metric-card"><div className="metric-icon green">✓</div><div><span>AI screening</span><strong>Active</strong></div></article>
      </section>
      <section className="dashboard-grid">
        <article className="panel create-panel">
          <div className="panel-heading"><div><p className="eyebrow">Create</p><h2>Post a new job</h2></div></div>
          <JobCreateForm />
        </article>
        <article className="panel jobs-panel" id="jobs">
          <div className="panel-heading"><div><p className="eyebrow">Pipeline</p><h2>Active jobs <span className="count">{jobs.length}</span></h2></div></div>
          {jobs.length === 0 ? (
            <div className="empty-state"><div className="empty-icon">＋</div><strong>No open roles yet</strong><p>Create your first job to start screening candidates.</p></div>
          ) : (
            <div className="job-list">
              {jobs.map((job) => (
                <Link key={job.id} href={`/jobs/${job.id}`} className="job-row">
                  <div className="job-avatar">{job.title.charAt(0).toUpperCase()}</div>
                  <div className="job-details"><strong>{job.title}</strong><p>{job.description.slice(0, 110)}{job.description.length > 110 ? '…' : ''}</p></div>
                  <div className="candidate-count"><strong>{job._count.candidates}</strong><span>candidates</span></div>
                  <span className="row-arrow">›</span>
                </Link>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
