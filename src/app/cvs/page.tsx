import { prisma } from '@/lib/prisma';
import { CvLibrary, type CvLibraryItem } from '@/components/CvLibrary';

export const dynamic = 'force-dynamic';

export default async function CvsPage() {
  const [total, candidates] = await Promise.all([
    prisma.candidate.count(),
    prisma.candidate.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        jobId: true,
        name: true,
        fileName: true,
        skills: true,
        yearsExp: true,
        score: true,
        status: true,
        job: { select: { title: true } },
      },
    }),
  ]);
  const items: CvLibraryItem[] = candidates.map((candidate) => ({
    id: candidate.id,
    jobId: candidate.jobId,
    jobTitle: candidate.job.title,
    name: candidate.name,
    fileName: candidate.fileName,
    skills: candidate.skills,
    yearsExp: candidate.yearsExp,
    score: candidate.score,
    status: candidate.status,
    similarity: null,
    matchType: null,
  }));

  return (
    <div className="page">
      <header className="page-header jobs-page-header">
        <div>
          <p className="eyebrow">Talent workspace</p>
          <h1>CV library</h1>
          <p className="jobs-page-description">Search every imported CV against your hiring requirements.</p>
        </div>
        <span className="candidate-library-count">{total} CV{total === 1 ? '' : 's'}</span>
      </header>
      <CvLibrary initialCandidates={items} totalCount={total} />
    </div>
  );
}
