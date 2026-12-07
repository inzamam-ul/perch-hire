import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { findDuplicateCandidates } from '@/lib/duplicates';
import { CandidateActions } from '@/components/CandidateActions';
import { CandidateWorkflow } from '@/components/CandidateWorkflow';

export const dynamic = 'force-dynamic';

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({
    where: { id },
    include: {
      job: true,
      activities: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!candidate) notFound();
  const duplicates = await findDuplicateCandidates(candidate.id);

  return (
    <div className="page">
      <header className="candidate-header">
        <Link href={`/jobs/${candidate.jobId}`} className="back-link">‹ <span>{candidate.job.title}</span></Link>
        <div className="candidate-heading">
          <div className="candidate-avatar large">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</div>
          <div><p className="eyebrow">Candidate profile</p><h1>{candidate.name || candidate.fileName}</h1><p className="candidate-meta">{candidate.email && <span>{candidate.email}</span>}{candidate.yearsExp !== null && <span>{candidate.yearsExp} years experience</span>}</p></div>
        </div>
        {candidate.skills.length > 0 && (
          <div className="chips candidate-chips">{candidate.skills.map((s) => <span key={s} className="chip">{s}</span>)}</div>
        )}
      </header>

      <CandidateWorkflow
        candidateId={candidate.id}
        candidateName={candidate.name || 'there'}
        candidateEmail={candidate.email}
        jobTitle={candidate.job.title}
        initialStatus={candidate.status}
        initialActivities={candidate.activities.map((activity) => ({ ...activity, createdAt: activity.createdAt.toISOString() }))}
        emailConfigured={Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)}
      />

      <CandidateActions
        candidateId={candidate.id}
        initialScore={candidate.score}
        initialSummary={candidate.summary}
        initialStrengths={candidate.strengths}
        initialGaps={candidate.gaps}
      />

      {duplicates.length > 0 && (
        <section className="panel duplicates-panel">
          <div className="panel-heading"><div><p className="eyebrow">Duplicate detection</p><h2>Possible duplicates <span className="count">{duplicates.length}</span></h2></div></div>
          <div className="duplicate-list">
            {duplicates.map((duplicate) => (
              <Link key={duplicate.id} href={`/candidates/${duplicate.id}`} className="duplicate-row">
                <span className="candidate-avatar">{(duplicate.name || duplicate.fileName).charAt(0).toUpperCase()}</span>
                <span className="duplicate-info">
                  <strong>{duplicate.name || duplicate.fileName}</strong>
                  <small>{duplicate.jobTitle}{duplicate.email ? ` · ${duplicate.email}` : ''}</small>
                </span>
                <span className="duplicate-reasons">
                  {duplicate.reasons.map((reason) => (
                    <span key={reason} className="duplicate-reason">
                      {reason === 'same_email' ? 'Same email' : `${Math.round((duplicate.similarity ?? 0) * 100)}% similar CV`}
                    </span>
                  ))}
                </span>
              </Link>
            ))}
          </div>
          <p className="duplicate-note">Matched by identical email address or ≥92% CV embedding similarity. Review both profiles before rejecting either.</p>
        </section>
      )}

      <section className="panel cv-panel">
        <div className="panel-heading"><div><p className="eyebrow">Source document</p><h2>Extracted CV text</h2></div></div>
        <p className="cv-text">{candidate.rawText.slice(0, 4000)}</p>
      </section>
    </div>
  );
}
