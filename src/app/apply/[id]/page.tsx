import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApplicationForm } from '@/components/ApplicationForm';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function ApplyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id },
    select: { id: true, title: true, description: true, requirements: true },
  });
  if (!job) notFound();

  return (
    <div className="public-page">
      <header className="public-header"><Link href="/careers" className="brand public-brand"><span className="brand-mark">P</span><span>PerchHire</span></Link><Link href="/careers" className="back-link">‹ <span>All roles</span></Link></header>
      <div className="application-layout">
        <section className="application-job">
          <p className="eyebrow">You’re applying for</p>
          <h1>{job.title}</h1>
          <p className="job-description">{job.description}</p>
          {job.requirements && <div className="public-requirements"><strong>What we’re looking for</strong><p>{job.requirements}</p></div>}
        </section>
        <section className="panel application-card">
          <div className="panel-heading"><div><p className="eyebrow">Your next step</p><h2>Submit your application</h2></div></div>
          <div className="application-card-body"><ApplicationForm jobId={job.id} /></div>
        </section>
      </div>
      <footer className="public-footer">Your application and CV are shared only with the recruiting team for this role.</footer>
    </div>
  );
}
