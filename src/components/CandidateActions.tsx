'use client';

import { useState } from 'react';

interface Props {
  candidateId: string;
  initialScore: number | null;
  initialSummary: string | null;
  initialStrengths: string[];
  initialGaps: string[];
}

export function CandidateActions({ candidateId, initialScore, initialSummary, initialStrengths, initialGaps }: Props) {
  const [score, setScore] = useState(initialScore);
  const [summary, setSummary] = useState(initialSummary);
  const [strengths, setStrengths] = useState(initialStrengths);
  const [gaps, setGaps] = useState(initialGaps);
  const [questions, setQuestions] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<'analyze' | 'questions' | null>(null);
  const [error, setError] = useState('');

  async function run(action: 'analyze' | 'questions') {
    setBusy(action);
    setError('');
    try {
      const res = await fetch(`/api/candidates/${candidateId}/${action}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'failed');
      if (action === 'analyze') {
        setScore(data.score);
        setSummary(data.summary);
        setStrengths(data.strengths);
        setGaps(data.gaps);
      } else {
        setQuestions(data.questions);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const cls = score === null ? 'none' : score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low';

  return (
    <div className="candidate-actions-grid">
      <section className="panel analysis-panel">
        <div className="panel-heading analysis-heading">
          <div><p className="eyebrow">AI evaluation</p><h2>Candidate analysis</h2></div>
          <div className="analysis-controls">
            {score !== null && <div className="score-ring"><span className={`badge ${cls}`}>{score}</span><small>/100</small></div>}
            <button className="primary-button compact" onClick={() => run('analyze')} disabled={busy !== null}>
              {busy === 'analyze' ? 'Scoring…' : score === null ? 'Run analysis' : 'Re-run analysis'}
            </button>
          </div>
        </div>
        {summary && <p className="analysis-summary">{summary}</p>}
        {strengths.length + gaps.length > 0 && (
          <div className="analysis-grid">
            <div className="insight-block strength-block">
              <p className="insight-title">Strengths <span>{strengths.length}</span></p>
              <ul className="tight good">{strengths.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
            <div className="insight-block gap-block">
              <p className="insight-title">Gaps <span>{gaps.length}</span></p>
              <ul className="tight bad">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            </div>
          </div>
        )}
        {error && <p className="error-message">⚠ {error}</p>}
      </section>

      <section className="panel questions-panel">
        <div className="panel-heading"><div><p className="eyebrow">Prepare</p><h2>Interview guide</h2></div>
          <button className="secondary-button" onClick={() => run('questions')} disabled={busy !== null}>
            {busy === 'questions' ? 'Generating…' : 'Generate questions'}
          </button>
        </div>
        {questions ? <ol className="question-list">{questions.map((q) => <li key={q}>{q}</li>)}</ol> : <div className="questions-empty"><span>✦</span><p>Generate role-specific questions based on this candidate’s profile.</p></div>}
      </section>
    </div>
  );
}
