'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CandidateStatus } from '@/generated/prisma/enums';
import { candidateStatusClass, candidateStatusLabel } from '@/lib/candidate-status';
import { TablePagination } from '@/components/TablePagination';

export interface CvLibraryItem {
  id: string;
  jobId: string;
  jobTitle: string;
  name: string | null;
  fileName: string;
  skills: string[];
  yearsExp: number | null;
  score: number | null;
  status: CandidateStatus;
  similarity: number | null;
  matchType: 'semantic' | 'keyword' | null;
}

function scoreBadge(score: number | null) {
  if (score === null) return <span className="badge none">not scored</span>;
  const cls = score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';
  return <span className={`badge ${cls}`}>{score}</span>;
}

export function CvLibrary({ initialCandidates, totalCount, initialPage, initialPageCount }: {
  initialCandidates: CvLibraryItem[];
  totalCount: number;
  initialPage: number;
  initialPageCount: number;
}) {
  const RESULT_PAGE_SIZE = 10;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CvLibraryItem[] | null>(null);
  const [resultPage, setResultPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const resultPageCount = results ? Math.max(1, Math.ceil(results.length / RESULT_PAGE_SIZE)) : 1;
  const visibleResults = results
    ? results.slice((resultPage - 1) * RESULT_PAGE_SIZE, resultPage * RESULT_PAGE_SIZE)
    : null;
  const visibleCandidates = visibleResults ?? initialCandidates;

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requirements = query.trim();
    if (!requirements) {
      setError('Describe the candidate requirements to search.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/candidates/search?q=${encodeURIComponent(requirements)}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Search failed (${response.status})`);
      if (!Array.isArray(data?.results)) throw new Error('Search returned an invalid response');
      setResults(data.results);
      setResultPage(1);
      setNotice(typeof data.notice === 'string' ? data.notice : '');
    } catch (err) {
      setResults(null);
      setNotice('');
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function clearSearch() {
    setQuery('');
    setResults(null);
    setResultPage(1);
    setError('');
    setNotice('');
  }

  return (
    <>
      <section className="panel cv-library-search">
        <div className="panel-heading">
          <div><p className="eyebrow">AI-powered search</p><h2>What does this role require?</h2></div>
        </div>
        <form className="cv-library-search-form" onSubmit={search}>
          <label htmlFor="candidate-requirements">Describe skills, experience, and qualifications</label>
          <textarea
            id="candidate-requirements"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            maxLength={1000}
            rows={3}
            placeholder="e.g. Senior React developer with 5+ years building accessible SaaS products, TypeScript, and AWS experience"
          />
          <div className="cv-search-footer">
            <p>Searches CV content across all jobs and ranks the closest matches.</p>
            <div>
              {results && <button type="button" className="secondary-button" onClick={clearSearch}>Clear search</button>}
              <button type="submit" className="primary-button compact" disabled={busy || !totalCount}>
                {busy ? 'Searching CVs…' : 'Search candidates'}
              </button>
            </div>
          </div>
          {error && <p className="search-error" role="alert">{error}</p>}
          {notice && <p className="cv-search-notice" role="status">{notice}</p>}
        </form>
      </section>

      <section className="panel candidates-panel cv-library-results">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">{results ? 'Requirement matches' : 'CV collection'}</p>
            <h2>{results ? 'Best-matching candidates' : 'All CVs'} <span className="count">{results ? results.length : totalCount}</span></h2>
          </div>
        </div>
        {visibleCandidates.length === 0 ? (
          <div className="empty-state table-empty">
            <div className="empty-icon">{results ? '⌕' : '▤'}</div>
            <strong>{results ? 'No matching CVs found' : 'No CVs in the library yet'}</strong>
            <p>{results ? 'Try broadening the requirements or adding related skills and experience.' : 'Upload CVs from a job pipeline to add them to the searchable library.'}</p>
            {!results && <Link href="/jobs" className="text-link">Browse jobs</Link>}
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Candidate</th><th>Job</th><th>Stage</th><th>Skills</th><th>Experience</th>{results && <th>Match</th>}<th>AI score</th><th></th></tr>
              </thead>
              <tbody>
                {visibleCandidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <Link href={`/candidates/${candidate.id}`} className="candidate-name">
                        <span className="candidate-avatar">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</span>
                        <span><strong>{candidate.name || candidate.fileName}</strong><small>{candidate.fileName}</small></span>
                      </Link>
                    </td>
                    <td><Link href={`/jobs/${candidate.jobId}`} className="shortlist-job-link">{candidate.jobTitle}</Link></td>
                    <td><span className={`candidate-status ${candidateStatusClass(candidate.status)}`}>{candidateStatusLabel(candidate.status)}</span></td>
                    <td><div className="chips">{candidate.skills.slice(0, 3).map((skill) => <span key={skill} className="chip">{skill}</span>)}</div></td>
                    <td><span className="experience">{candidate.yearsExp !== null ? `${candidate.yearsExp} years` : 'Not listed'}</span></td>
                    {results && <td><span className="cv-match-score">{candidate.matchType === 'keyword' ? 'Keyword hit' : candidate.similarity === null ? '—' : `${Math.round(candidate.similarity * 100)}% semantic`}</span></td>}
                    <td>{scoreBadge(candidate.score)}</td>
                    <td><Link href={`/candidates/${candidate.id}`} className="shortlist-view-link">View CV</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {results ? (
          resultPageCount > 1 && (
            <div className="table-pagination">
              <span className="table-pagination-info">Page {resultPage} of {resultPageCount} · {results.length} matches</span>
              <div className="table-pagination-nav">
                {resultPage > 1 ? (
                  <button type="button" className="secondary-button" onClick={() => setResultPage(resultPage - 1)}>‹ Newer</button>
                ) : (
                  <span className="secondary-button is-disabled" aria-disabled="true">‹ Newer</span>
                )}
                {resultPage < resultPageCount ? (
                  <button type="button" className="secondary-button" onClick={() => setResultPage(resultPage + 1)}>Older ›</button>
                ) : (
                  <span className="secondary-button is-disabled" aria-disabled="true">Older ›</span>
                )}
              </div>
            </div>
          )
        ) : (
          <TablePagination page={initialPage} pageCount={initialPageCount} total={totalCount} label="CVs" />
        )}
      </section>
    </>
  );
}
