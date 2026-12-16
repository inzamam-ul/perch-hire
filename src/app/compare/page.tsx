import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { candidateStatusClass, candidateStatusLabel } from '@/lib/candidate-status';
import { ComparePicker } from '@/components/ComparePicker';
import { CompareVerdict } from '@/components/CompareVerdict';

export const dynamic = 'force-dynamic';

function scoreBadge(score: number | null) {
  if (score === null) return <span className="badge none">not scored</span>;
  const cls = score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';
  return <span className={`badge ${cls}`}>{score}</span>;
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string; role?: string }> }) {
  const { a, b, role } = await searchParams;

  const [allCandidates, jobs] = await Promise.all([
    prisma.candidate.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, name: true, fileName: true, job: { select: { title: true } } },
    }),
    prisma.job.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, title: true } }),
  ]);
  const options = allCandidates.map((candidate) => ({
    id: candidate.id,
    label: candidate.name || candidate.fileName,
    jobTitle: candidate.job.title,
  }));
  const roleJob = role ? jobs.find((job) => job.id === role) ?? null : null;

  const idsValid = Boolean(a && b && a !== b);
  const pair = idsValid
    ? await prisma.candidate.findMany({ where: { id: { in: [a!, b!] } }, include: { job: true } })
    : [];
  const first = pair.find((candidate) => candidate.id === a) ?? null;
  const second = pair.find((candidate) => candidate.id === b) ?? null;
  const pairReady = Boolean(first && second);

  const cards = [first, second].filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null);

  return (
    <div className="page">
      <header className="page-header jobs-page-header">
        <div>
          <p className="eyebrow">Decision support</p>
          <h1>Compare candidates</h1>
          <p className="jobs-page-description">Two profiles side by side — scores, skills, strengths and gaps — with an AI verdict on top.</p>
        </div>
        <Link href="/shortlist" className="secondary-button">View shortlist <span aria-hidden="true">→</span></Link>
      </header>

      <section className="panel candidates-panel">
        <div className="panel-heading"><div><p className="eyebrow">Pick a pair</p><h2>Who goes head to head?</h2></div></div>
        {options.length < 2 ? (
          <div className="empty-state table-empty"><div className="empty-icon">◎</div><strong>Not enough candidates</strong><p>Upload at least two CVs to compare candidates.</p></div>
        ) : (
          <ComparePicker candidates={options} jobs={jobs} initialA={a ?? ''} initialB={b ?? ''} initialRole={roleJob?.id ?? ''} />
        )}
      </section>

      {idsValid && !pairReady && (
        <section className="panel candidates-panel">
          <div className="empty-state table-empty"><div className="empty-icon">⚠</div><strong>Candidate not found</strong><p>One of these profiles no longer exists. Pick a new pair above.</p></div>
        </section>
      )}

      {pairReady && (
        <>
          <div className="compare-grid">
            {cards.map((candidate) => (
              <article key={candidate.id} className="panel compare-card">
                <div className="compare-card-header">
                  <span className="candidate-avatar large">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</span>
                  <div className="compare-card-title">
                    <Link href={`/candidates/${candidate.id}`} className="compare-name">{candidate.name || candidate.fileName}</Link>
                    <small>{candidate.job.title}</small>
                  </div>
                  <div className="compare-card-badges">
                    {scoreBadge(candidate.score)}
                    <span className={`candidate-status ${candidateStatusClass(candidate.status)}`}>{candidateStatusLabel(candidate.status)}</span>
                  </div>
                </div>

                <div className="compare-meta">
                  <span>{candidate.yearsExp !== null ? `${candidate.yearsExp} years experience` : 'Experience not listed'}</span>
                  <span>{candidate.education || 'Education not listed'}</span>
                  {candidate.email && <span>{candidate.email}</span>}
                </div>

                {candidate.summary && <p className="compare-summary">{candidate.summary}</p>}

                {candidate.skills.length > 0 && (
                  <div className="chips compare-chips">{candidate.skills.map((skill) => <span key={skill} className="chip">{skill}</span>)}</div>
                )}

                <div className="compare-lists">
                  <div>
                    <h3>Strengths</h3>
                    {candidate.strengths.length ? (
                      <ul className="compare-list strengths">{candidate.strengths.map((item) => <li key={item}>{item}</li>)}</ul>
                    ) : <p className="workflow-hint">Run AI analysis to fill strengths.</p>}
                  </div>
                  <div>
                    <h3>Gaps</h3>
                    {candidate.gaps.length ? (
                      <ul className="compare-list gaps">{candidate.gaps.map((item) => <li key={item}>{item}</li>)}</ul>
                    ) : <p className="workflow-hint">No gaps listed.</p>}
                  </div>
                </div>
              </article>
            ))}
          </div>

          <CompareVerdict
            firstId={first!.id}
            secondId={second!.id}
            firstName={first!.name || first!.fileName}
            secondName={second!.name || second!.fileName}
            roleJobId={roleJob?.id ?? null}
            roleTitle={roleJob?.title ?? null}
          />
        </>
      )}
    </div>
  );
}
