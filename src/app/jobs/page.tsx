import Link from 'next/link';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function JobsPage() {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { candidates: true } } },
  });

  return (
    <div className="page">
      <header className="page-header jobs-page-header">
        <div>
          <p className="eyebrow">Recruiting workspace</p>
          <h1>Jobs</h1>
          <p className="jobs-page-description">Manage roles and review their candidate pipelines.</p>
        </div>
        <Link href="/#jobs" className="primary-button jobs-create-link">Post a job <span aria-hidden="true">→</span></Link>
      </header>

      <section className="panel jobs-index-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Pipeline</p>
            <h2>All jobs <span className="count">{jobs.length}</span></h2>
          </div>
        </div>
        {jobs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">＋</div>
            <strong>No jobs yet</strong>
            <p>Post a role to begin building your candidate pipeline.</p>
            <Link href="/#jobs" className="text-link">Create your first job</Link>
          </div>
        ) : (
          <div className="job-list">
            {jobs.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="job-row">
                <div className="job-avatar">{job.title.charAt(0).toUpperCase()}</div>
                <div className="job-details">
                  <strong>{job.title}</strong>
                  <p>{job.description.slice(0, 130)}{job.description.length > 130 ? '…' : ''}</p>
                </div>
                <div className="candidate-count">
                  <strong>{job._count.candidates}</strong>
                  <span>candidates</span>
                </div>
                <span className="row-arrow">›</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
