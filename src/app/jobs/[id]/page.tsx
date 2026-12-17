import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CandidateStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { CvUpload } from '@/components/CvUpload';
import { SearchBox } from '@/components/SearchBox';
import { ApplicationImport } from '@/components/ApplicationImport';
import { ScoreAllButton } from '@/components/ScoreAllButton';
import { BulkRejectButton } from '@/components/BulkRejectButton';
import { TABLE_PAGE_SIZE, TablePagination, parsePageParam } from '@/components/TablePagination';
import { candidateStatusClass, candidateStatusLabel } from '@/lib/candidate-status';

export const dynamic = 'force-dynamic';

function scoreBadge(score: number | null) {
  if (score === null) return <span className="badge none">not scored</span>;
  const cls = score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';
  return <span className={`badge ${cls}`}>{score}</span>;
}

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params;
  const { page: rawPage } = await searchParams;
  const totalCandidates = await prisma.candidate.count({ where: { jobId: id } });
  const pageCount = Math.max(1, Math.ceil(totalCandidates / TABLE_PAGE_SIZE));
  const page = Math.min(parsePageParam(rawPage), pageCount);
  const candidateSelect = {
    id: true, fileName: true, name: true, skills: true, status: true,
    yearsExp: true, score: true, summary: true,
  } as const;
  const [job, candidates, unscoredCount, newCount] = await Promise.all([
    prisma.job.findUnique({
      where: { id },
      include: {
        applications: {
          where: { candidate: null },
          orderBy: { createdAt: 'desc' },
          select: { id: true, name: true, email: true, fileName: true, createdAt: true },
        },
      },
    }),
    prisma.candidate.findMany({
      where: { jobId: id },
      orderBy: { score: { sort: 'desc', nulls: 'last' } },
      skip: (page - 1) * TABLE_PAGE_SIZE,
      take: TABLE_PAGE_SIZE,
      select: candidateSelect,
    }),
    prisma.candidate.count({ where: { jobId: id, score: null } }),
    prisma.candidate.count({ where: { jobId: id, status: CandidateStatus.NEW } }),
  ]);
  if (!job) notFound();
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

  return (
    <div className="page">
      <header className="detail-header">
        <Link href="/jobs" className="back-link">‹ <span>All jobs</span></Link>
        <div className="detail-title-row"><div><p className="eyebrow">Job pipeline</p><h1>{job.title}</h1></div><div className="detail-actions"><Link href={`/apply/${job.id}`} target="_blank" className="secondary-button">View applicant page ↗</Link><span className="status-pill"><i /> Active</span></div></div>
        <p className="job-description">{job.description}</p>
        {job.requirements && <p className="requirements"><strong>Requirements</strong><span>{job.requirements}</span></p>}
      </header>

      <section className="job-workspace">
        <div className="tool-grid">
          <article className="panel tool-panel"><div className="tool-heading"><div className="tool-icon purple">＋</div><div><p className="eyebrow">Source</p><h2>Upload CVs</h2></div></div><CvUpload jobId={job.id} /></article>
          <article className="panel tool-panel"><div className="tool-heading"><div className="tool-icon blue">⌕</div><div><p className="eyebrow">Discover</p><h2>Semantic search</h2></div></div><SearchBox jobId={job.id} /></article>
        </div>
        <ApplicationImport jobId={job.id} applications={job.applications.map((application) => ({ ...application, createdAt: application.createdAt.toISOString() }))} />
      </section>

      <section className="panel candidates-panel">
        <div className="panel-heading"><div><p className="eyebrow">Candidates</p><h2>Candidate pipeline <span className="count">{totalCandidates}</span></h2></div><div className="panel-actions"><ScoreAllButton jobId={job.id} unscoredCount={unscoredCount} /><BulkRejectButton jobId={job.id} newCount={newCount} emailConfigured={emailConfigured} /><Link href="/shortlist" className="secondary-button">View shortlist</Link></div></div>
        {totalCandidates === 0 && <div className="empty-state table-empty"><div className="empty-icon">◎</div><strong>No candidates yet</strong><p>Upload CV PDFs to begin AI screening.</p></div>}
        {totalCandidates > 0 && (
          <div className="table-scroll"><table>
            <thead>
              <tr><th>Candidate</th><th>Stage</th><th>Skills</th><th>Experience</th><th>AI score</th><th></th></tr>
            </thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/candidates/${c.id}`} className="candidate-name"><span className="candidate-avatar">{(c.name || c.fileName).charAt(0).toUpperCase()}</span><span><strong>{c.name || c.fileName}</strong>{c.summary && <small>{c.summary.slice(0, 72)}…</small>}</span></Link>
                  </td>
                  <td><span className={`candidate-status ${candidateStatusClass(c.status)}`}>{candidateStatusLabel(c.status)}</span></td>
                  <td><div className="chips">{c.skills.slice(0, 3).map((s) => <span key={s} className="chip">{s}</span>)}</div></td>
                  <td><span className="experience">{c.yearsExp !== null ? `${c.yearsExp} years` : 'Not listed'}</span></td>
                  <td>{scoreBadge(c.score)}</td>
                  <td><Link href={`/candidates/${c.id}`} className="row-arrow">›</Link></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        <TablePagination page={page} pageCount={pageCount} total={totalCandidates} label="candidates" />
      </section>
    </div>
  );
}
