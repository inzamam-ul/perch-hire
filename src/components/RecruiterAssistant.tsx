'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

interface AssistantCandidate {
  id: string;
  jobId: string;
  jobTitle: string;
  name: string | null;
  fileName: string;
  skills: string[];
  yearsExp: number | null;
  score: number | null;
  status: string;
  similarity: number;
  matchType: 'semantic' | 'keyword';
}

interface ComparedCandidate {
  id: string;
  name: string | null;
  fileName: string;
  jobId: string;
  jobTitle: string;
  status: string;
  score: number | null;
  summary: string | null;
  strengths: string[];
  gaps: string[];
  skills: string[];
  yearsExp: number | null;
  education: string | null;
}

interface BulkUpdateResult {
  toStatus: string;
  updatedCount: number;
  candidates: Array<{ id: string; name: string | null; fileName: string; fromStatus: string }>;
}

type AssistantStep =
  | { tool: 'search_candidates'; query: string; resultCount: number; matchTypes: Array<'semantic' | 'keyword'> }
  | { tool: 'compare_candidates'; names: string[]; foundCount: number }
  | { tool: 'bulk_update_status'; toStatus: string; updatedCount: number; minScore: number | null; jobTitle: string | null };

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: AssistantStep[];
  candidates?: AssistantCandidate[];
  comparisons?: ComparedCandidate[];
  bulkUpdates?: BulkUpdateResult[];
  error?: boolean;
}

const suggestions = [
  'Find senior React developers',
  'Shortlist everyone scoring 70 or above',
  'Compare the top two candidates',
];

function displayStatus(status: string) {
  return status.replaceAll('_', ' ').toLowerCase();
}

function stepArgs(step: AssistantStep) {
  if (step.tool === 'search_candidates') return { requirements: step.query };
  if (step.tool === 'compare_candidates') return { names: step.names };
  return {
    status: step.toStatus,
    ...(step.minScore !== null ? { minScore: step.minScore } : {}),
    ...(step.jobTitle ? { jobTitle: step.jobTitle } : {}),
  };
}

function stepSummary(step: AssistantStep) {
  if (step.tool === 'search_candidates') {
    return `${step.resultCount} ${step.resultCount === 1 ? 'match' : 'matches'}${step.matchTypes.length ? ` · ${step.matchTypes.join(' + ')} search` : ''}`;
  }
  if (step.tool === 'compare_candidates') {
    return `${step.foundCount} ${step.foundCount === 1 ? 'profile' : 'profiles'} loaded`;
  }
  return `${step.updatedCount} ${step.updatedCount === 1 ? 'candidate' : 'candidates'} moved to ${displayStatus(step.toStatus)}`;
}

export function RecruiterAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  if (
    pathname === '/login'
    || pathname === '/careers'
    || pathname.startsWith('/careers/')
    || pathname === '/apply'
    || pathname.startsWith('/apply/')
  ) return null;

  async function sendMessage(content: string) {
    const text = content.trim();
    if (!text || busy) return;

    const userMessage: AssistantMessage = { id: crypto.randomUUID(), role: 'user', content: text };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setDraft('');
    setBusy(true);
    try {
      const response = await fetch('/api/candidates/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation.slice(-12).map(({ role, content: messageContent }) => ({ role, content: messageContent })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Assistant request failed (${response.status})`);
      if (typeof data?.reply !== 'string' || !Array.isArray(data?.steps) || !Array.isArray(data?.candidates)) {
        throw new Error('The assistant returned an invalid response.');
      }
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.reply,
        steps: data.steps,
        candidates: data.candidates,
        comparisons: Array.isArray(data.comparisons) ? data.comparisons : [],
        bulkUpdates: Array.isArray(data.bulkUpdates) ? data.bulkUpdates : [],
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: (error as Error).message,
        error: true,
      }]);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  return (
    <div className={`recruiter-assistant${open ? ' is-open' : ''}`}>
      {open && (
        <section className="assistant-panel" aria-label="Chat with Rio">
          <header className="assistant-header">
            <div className="assistant-brand-icon" aria-hidden="true">🦜</div>
            <div className="assistant-heading">
              <strong>Rio</strong>
              <span>Your recruiting budgie · here to help</span>
            </div>
            <button type="button" className="assistant-close" aria-label="Close assistant" onClick={() => setOpen(false)}>×</button>
          </header>

          <div className="assistant-thread" ref={threadRef} aria-live="polite">
            {messages.length === 0 && (
              <div className="assistant-welcome">
                <span className="assistant-welcome-icon" aria-hidden="true">🦜</span>
                <strong>Hi, I’m Rio!</strong>
                <p>Your talking budgie for recruiting. I can search CVs, compare candidates side by side, and move people between stages — just ask. I’ll show my activity when I act.</p>
                <div className="assistant-suggestions">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => void sendMessage(suggestion)} disabled={busy}>
                      {suggestion}<span aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <article key={message.id} className={`assistant-message ${message.role}${message.error ? ' assistant-message-error' : ''}`}>
                <div className="assistant-bubble">{message.content}</div>
                {message.steps && message.steps.length > 0 && (
                  <details className="assistant-activity" open>
                    <summary><span aria-hidden="true">⌁</span> Rio’s activity <span className="assistant-step-count">{message.steps.length} {message.steps.length === 1 ? 'step' : 'steps'}</span></summary>
                    <ol>
                      {message.steps.map((step, index) => (
                        <li key={`${step.tool}-${index}`}>
                          <span className="assistant-step-check" aria-hidden="true">✓</span>
                          <div>
                            <strong>Tool call: {step.tool}</strong>
                            <code>{JSON.stringify(stepArgs(step))}</code>
                            <small>{stepSummary(step)}</small>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {message.bulkUpdates && message.bulkUpdates.length > 0 && (
                  <div className="assistant-bulk-updates">
                    {message.bulkUpdates.map((update, index) => (
                      <div key={`${update.toStatus}-${index}`} className="assistant-bulk-update">
                        <strong>Stage updated → {displayStatus(update.toStatus)} <span>{update.updatedCount}</span></strong>
                        <small>
                          {update.candidates.length
                            ? update.candidates.map((candidate) => candidate.name || candidate.fileName).join(' · ')
                            : 'No candidates matched the filters.'}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
                {message.comparisons && message.comparisons.length > 0 && (
                  <div className="assistant-candidates">
                    <p className="assistant-results-heading">Comparison <span>{message.comparisons.length}</span></p>
                    {message.comparisons.map((candidate) => (
                      <Link key={candidate.id} href={`/candidates/${candidate.id}`} className="assistant-candidate-card">
                        <span className="assistant-candidate-avatar">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</span>
                        <span className="assistant-candidate-info">
                          <strong>{candidate.name || candidate.fileName}</strong>
                          <small>{candidate.jobTitle} · {displayStatus(candidate.status)}</small>
                          <span className="assistant-candidate-evidence">
                            {candidate.skills.slice(0, 3).join(' · ') || 'Skills not listed'}
                            {candidate.yearsExp !== null ? ` · ${candidate.yearsExp} yrs` : ''}
                          </span>
                        </span>
                        <span className="assistant-match-score">{candidate.score !== null ? candidate.score : '—'}</span>
                      </Link>
                    ))}
                    <p className="assistant-evidence-note">Scores and summaries come from AI screening; open a profile for the full breakdown of strengths and gaps.</p>
                    {message.comparisons.length >= 2 && (
                      <Link
                        href={`/compare?a=${message.comparisons[0].id}&b=${message.comparisons[1].id}`}
                        className="assistant-compare-link"
                      >
                        Open side-by-side comparison <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </div>
                )}
                {message.candidates && message.candidates.length > 0 && (
                  <div className="assistant-candidates">
                    <p className="assistant-results-heading">Candidate matches <span>{message.candidates.length}</span></p>
                    {message.candidates.map((candidate) => (
                      <Link key={candidate.id} href={`/candidates/${candidate.id}`} className="assistant-candidate-card">
                        <span className="assistant-candidate-avatar">{(candidate.name || candidate.fileName).charAt(0).toUpperCase()}</span>
                        <span className="assistant-candidate-info">
                          <strong>{candidate.name || candidate.fileName}</strong>
                          <small>{candidate.jobTitle} · {displayStatus(candidate.status)}</small>
                          <span className="assistant-candidate-evidence">
                            {candidate.skills.slice(0, 3).join(' · ') || 'Skills not listed'}
                            {candidate.yearsExp !== null ? ` · ${candidate.yearsExp} yrs` : ''}
                          </span>
                        </span>
                        <span className="assistant-match-score">
                          {candidate.matchType === 'keyword'
                            ? 'Keyword'
                            : `${Math.round(Math.max(0, Math.min(1, candidate.similarity)) * 100)}%`}
                        </span>
                      </Link>
                    ))}
                    <p className="assistant-evidence-note">Match details are based on listed CV skills and experience; open a profile to review the full CV.</p>
                  </div>
                )}
              </article>
            ))}

            {busy && (
              <div className="assistant-working" role="status">
                <span className="assistant-spinner" aria-hidden="true" />
                <span>Rio is putting together an answer…</span>
              </div>
            )}
          </div>

          <form className="assistant-composer" onSubmit={submit}>
            <label className="visually-hidden" htmlFor="assistant-message">Message Rio</label>
            <textarea
              id="assistant-message"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(draft);
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder="Ask Rio anything…"
              disabled={busy}
            />
            <button type="submit" className="assistant-send" aria-label="Send message" disabled={busy || !draft.trim()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
            <small>AI summaries can be imperfect. Verify details in the candidate profile.</small>
          </form>
        </section>
      )}

      <button
        type="button"
        className="assistant-launcher"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close Rio chat' : 'Chat with Rio'}
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L4 20l4-1.1A8.5 8.5 0 1 0 12 3.5Z" />
            <path d="M8.5 10h7M8.5 13.5h4" />
          </svg>
        )}
        {!open && <span>Chat with Rio</span>}
      </button>
    </div>
  );
}
