import Link from 'next/link';
import { CandidateActivityType, CandidateStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { candidateStatusClass, candidateStatusLabel } from '@/lib/candidate-status';
import { TABLE_PAGE_SIZE, TablePagination, parsePageParam } from '@/components/TablePagination';

export const dynamic = 'force-dynamic';

function scoreBadge(score: number | null) {
  if (score === null) return <span className="badge none">not scored</span>;
  const cls = score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';
  return <span className={`badge ${cls}`}>{score}</span>;
}

export default async function ShortlistPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: rawPage } = await searchParams;
  const where = {
    OR: [
      { status: CandidateStatus.SHORTLISTED },
      {
        activities: {
          some: {
            type: CandidateActivityType.STATUS_CHANGED,
            toStatus: CandidateStatus.SHORTLISTED,
          },
        },
      },
    ],
  };
  const total = await prisma.candidate.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / TABLE_PAGE_SIZE));
  const page = Math.min(parsePageParam(rawPage), pageCount);
  const candidates = await prisma.candidate.findMany({
    where,
    orderBy: [{ score: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
    skip: (page - 1) * TABLE_PAGE_SIZE,
    take: TABLE_PAGE_SIZE,
    select: {
      id: true,
      fileName: true,
      name: true,
      skills: true,
      yearsExp: true,
      score: true,
      summary: true,
      status: true,
      job: { select: { id: true, title: true } },
    },
  });

  return (
    <div className="page">
      <header className="page-header jobs-page-header">
        <div>
          <p className="eyebrow">Candidate pipeline</p>
          <h1>Shortlist</h1>
          <p className="jobs-page-description">Candidates who have been shortlisted, shown with their current stage.</p>
        </div>
        <Link href="/jobs" className="secondary-button">Browse jobs <span aria-hidden="true">→</span></Link>
      </header>

      <section className="panel candidates-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Selected candidates</p>
            <h2>Shortlisted candidates <span className="count">{total}</span></h2>
          </div>
        </div>
        {candidates.length === 0 ? (
          <div className="empty-state table-empty">
            <div className="empty-icon">☆</div>
            <strong>Your shortlist is empty</strong>
            <p>Open a job, choose a candidate, and change their stage to Shortlisted.</p>
            <Link href="/jobs" className="text-link">Browse jobs</Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Candidate</th><th>Job</th><th>Stage</th><th>Skills</th><th>Experience</th><th>AI score</th><th></th></tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <Link href={`/candidates/${candidate.id}`} className="candidate-name">
                        <span className="candidate-avatar">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</span>
                        <span><strong>{candidate.name || candidate.fileName}</strong>{candidate.summary && <small>{candidate.summary.slice(0, 72)}…</small>}</span>
                      </Link>
                    </td>
                    <td><Link href={`/jobs/${candidate.job.id}`} className="shortlist-job-link">{candidate.job.title}</Link></td>
                    <td><span className={`candidate-status ${candidateStatusClass(candidate.status)}`}>{candidateStatusLabel(candidate.status)}</span></td>
                    <td><div className="chips">{candidate.skills.slice(0, 3).map((skill) => <span key={skill} className="chip">{skill}</span>)}</div></td>
                    <td><span className="experience">{candidate.yearsExp !== null ? `${candidate.yearsExp} years` : 'Not listed'}</span></td>
                    <td>{scoreBadge(candidate.score)}</td>
                    <td><Link href={`/candidates/${candidate.id}`} className="shortlist-view-link">View profile</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <TablePagination page={page} pageCount={pageCount} total={total} label="candidates" />
      </section>
    </div>
  );
}
