'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export interface CompareOption {
  id: string;
  label: string;
}

export function ComparePicker({ candidates, initialA, initialB }: { candidates: CompareOption[]; initialA: string; initialB: string }) {
  const router = useRouter();
  const [first, setFirst] = useState(initialA);
  const [second, setSecond] = useState(initialB);

  const valid = first && second && first !== second;

  function compare() {
    if (!valid) return;
    router.push(`/compare?a=${first}&b=${second}`);
  }

  return (
    <div className="compare-picker">
      <label>
        <span>Candidate A</span>
        <select value={first} onChange={(event) => setFirst(event.currentTarget.value)}>
          <option value="">Choose a candidate…</option>
          {candidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>{candidate.label}</option>
          ))}
        </select>
      </label>
      <span className="compare-picker-vs" aria-hidden="true">vs</span>
      <label>
        <span>Candidate B</span>
        <select value={second} onChange={(event) => setSecond(event.currentTarget.value)}>
          <option value="">Choose a candidate…</option>
          {candidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id} disabled={candidate.id === first}>{candidate.label}</option>
          ))}
        </select>
      </label>
      <button type="button" className="primary-button compact" onClick={compare} disabled={!valid}>Compare</button>
    </div>
  );
}
