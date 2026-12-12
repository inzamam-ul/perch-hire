import Link from 'next/link';
import { CandidateStatus } from '@/generated/prisma/enums';
import { candidateStatusLabel } from '@/lib/candidate-status';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const FUNNEL_STAGES = [
  CandidateStatus.NEW,
  CandidateStatus.SHORTLISTED,
  CandidateStatus.INTERVIEW_INVITED,
  CandidateStatus.TEST_SENT,
  CandidateStatus.HIRED,
] as const;

const SCORE_BUCKETS = [
  { label: 'Strong match (70–100)', cls: 'high', test: (score: number) => score >= 70 },
  { label: 'Medium match (40–69)', cls: 'mid', test: (score: number) => score >= 40 && score < 70 },
  { label: 'Weak match (0–39)', cls: 'low', test: (score: number) => score < 40 },
] as const;

export default async function AnalyticsPage() {
  const [jobs, statusGroups, scoreGroups, scored, unscoredCount] = await Promise.all([
    prisma.job.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, title: true } }),
    prisma.candidate.groupBy({ by: ['jobId', 'status'], _count: { _all: true } }),
    prisma.candidate.groupBy({ by: ['jobId'], _avg: { score: true }, _count: { score: true } }),
    prisma.candidate.findMany({ where: { score: { not: null } }, select: { score: true } }),
    prisma.candidate.count({ where: { score: null } }),
  ]);

  const totalCandidates = statusGroups.reduce((total, group) => total + group._count._all, 0);
  const hiredCount = statusGroups
    .filter((group) => group.status === CandidateStatus.HIRED)
    .reduce((total, group) => total + group._count._all, 0);
  const averageScore = scored.length
    ? Math.round(scored.reduce((total, candidate) => total + (candidate.score ?? 0), 0) / scored.length)
    : null;

  const bucketCounts = SCORE_BUCKETS.map((bucket) => ({
    ...bucket,
    count: scored.filter((candidate) => candidate.score !== null && bucket.test(candidate.score)).length,
  }));
  const bucketMax = Math.max(1, ...bucketCounts.map((bucket) => bucket.count), unscoredCount);

  const jobAnalytics = jobs.map((job) => {
    const stages = FUNNEL_STAGES.map((stage) => ({
      stage,
      count: statusGroups.find((group) => group.jobId === job.id && group.status === stage)?._count._all ?? 0,
    }));
    const rejected = statusGroups.find((group) => group.jobId === job.id && group.status === CandidateStatus.REJECTED)?._count._all ?? 0;
    const total = stages.reduce((sum, stage) => sum + stage.count, 0) + rejected;
    const scoring = scoreGroups.find((group) => group.jobId === job.id);
    return {
      ...job,
      stages,
      rejected,
      total,
      averageScore: scoring?._avg.score != null ? Math.round(scoring._avg.score) : null,
      scoredCount: scoring?._count.score ?? 0,
    };
  });

  return (
    <div className="page">
      <header className="page-header jobs-page-header">
        <div>
          <p className="eyebrow">Recruiting intelligence</p>
          <h1>Analytics</h1>
          <p className="jobs-page-description">Pipeline funnel, scoring coverage, and score quality across every job.</p>
        </div>
        <Link href="/jobs" className="secondary-button">Browse jobs <span aria-hidden="true">→</span></Link>
      </header>

      <section className="metric-grid" aria-label="Recruiting analytics summary">
        <article className="metric-card"><div className="metric-icon violet">▤</div><div><span>Open roles</span><strong>{jobs.length}</strong></div></article>
        <article className="metric-card"><div className="metric-icon blue">◎</div><div><span>Total candidates</span><strong>{totalCandidates}</strong></div></article>
        <article className="metric-card"><div className="metric-icon green">✓</div><div><span>Average AI score</span><strong>{averageScore ?? '—'}</strong></div></article>
        <article className="metric-card"><div className="metric-icon amber">★</div><div><span>Hired</span><strong>{hiredCount}</strong></div></article>
      </section>

      <section className="panel candidates-panel">
        <div className="panel-heading">
          <div><p className="eyebrow">Score quality</p><h2>Score distribution <span className="count">{scored.length + unscoredCount}</span></h2></div>
        </div>
        {scored.length + unscoredCount === 0 ? (
          <div className="empty-state table-empty"><div className="empty-icon">◎</div><strong>No candidates yet</strong><p>Upload CVs and run AI scoring to see the distribution.</p></div>
        ) : (
          <div className="funnel">
            {bucketCounts.map((bucket) => (
              <div key={bucket.label} className="funnel-row">
                <span className="funnel-label">{bucket.label}</span>
                <div className="funnel-track"><div className={`funnel-fill score-${bucket.cls}`} style={{ width: `${Math.max(bucket.count ? 3 : 0, Math.round((bucket.count / bucketMax) * 100))}%` }} /></div>
                <span className="funnel-count">{bucket.count}</span>
              </div>
            ))}
            <div className="funnel-row">
              <span className="funnel-label">Not scored yet</span>
              <div className="funnel-track"><div className="funnel-fill score-none" style={{ width: `${Math.max(unscoredCount ? 3 : 0, Math.round((unscoredCount / bucketMax) * 100))}%` }} /></div>
              <span className="funnel-count">{unscoredCount}</span>
            </div>
          </div>
        )}
      </section>

      {jobAnalytics.length > 0 && (
        <section className="analytics-job-grid" aria-label="Pipeline funnel per job">
          {jobAnalytics.map((job) => (
            <article key={job.id} className="panel candidates-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">Pipeline funnel</p><h2>{job.title} <span className="count">{job.total}</span></h2></div>
                <Link href={`/jobs/${job.id}`} className="secondary-button">Open job</Link>
              </div>
              {job.total === 0 ? (
                <div className="empty-state table-empty"><div className="empty-icon">＋</div><strong>No candidates yet</strong><p>Upload CVs on the job page to start the funnel.</p></div>
              ) : (
                <>
                  <div className="funnel">
                    {job.stages.map(({ stage, count }) => (
                      <div key={stage} className="funnel-row">
                        <span className="funnel-label">{candidateStatusLabel(stage)}</span>
                        <div className="funnel-track">
                          <div className={`funnel-fill stage-${stage.toLowerCase().replaceAll('_', '-')}`} style={{ width: `${Math.max(count ? 3 : 0, Math.round((count / job.total) * 100))}%` }} />
                        </div>
                        <span className="funnel-count">{count}</span>
                      </div>
                    ))}
                  </div>
                  <div className="funnel-meta">
                    <span>Average score <strong>{job.averageScore ?? '—'}</strong></span>
                    <span>Scored <strong>{job.scoredCount}/{job.total}</strong></span>
                    <span>Rejected <strong>{job.rejected}</strong></span>
                  </div>
                </>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
