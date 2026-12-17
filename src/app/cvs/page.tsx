import { prisma } from '@/lib/prisma';
import { CvLibrary, type CvLibraryItem } from '@/components/CvLibrary';
import { TABLE_PAGE_SIZE, parsePageParam } from '@/components/TablePagination';

export const dynamic = 'force-dynamic';

export default async function CvsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: rawPage } = await searchParams;
  const total = await prisma.candidate.count();
  const pageCount = Math.max(1, Math.ceil(total / TABLE_PAGE_SIZE));
  const page = Math.min(parsePageParam(rawPage), pageCount);
  const candidates = await prisma.candidate.findMany({
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * TABLE_PAGE_SIZE,
    take: TABLE_PAGE_SIZE,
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
  });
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
      <CvLibrary initialCandidates={items} totalCount={total} initialPage={page} initialPageCount={pageCount} />
    </div>
  );
}
