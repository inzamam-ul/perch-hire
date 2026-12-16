'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export interface CompareOption {
  id: string;
  label: string;
  jobTitle: string;
}

export interface CompareJob {
  id: string;
  title: string;
}

export function ComparePicker({ candidates, jobs, initialA, initialB, initialRole }: {
  candidates: CompareOption[];
  jobs: CompareJob[];
  initialA: string;
  initialB: string;
  initialRole: string;
}) {
  const router = useRouter();
  const [first, setFirst] = useState(initialA);
  const [second, setSecond] = useState(initialB);
  const [role, setRole] = useState(initialRole);

  const valid = first && second && first !== second;

  function compare() {
    if (!valid) return;
    const params = new URLSearchParams({ a: first, b: second });
    if (role) params.set('role', role);
    router.push(`/compare?${params.toString()}`);
  }

  const jobTitles = jobs.map((job) => job.title);

  function candidateOptions(disabledId?: string) {
    return jobTitles.map((title) => {
      const inJob = candidates.filter((candidate) => candidate.jobTitle === title);
      if (inJob.length === 0) return null;
      return (
        <optgroup key={title} label={title}>
          {inJob.map((candidate) => (
            <option key={candidate.id} value={candidate.id} disabled={candidate.id === disabledId}>{candidate.label}</option>
          ))}
        </optgroup>
      );
    });
  }

  return (
    <div className="compare-picker-wrap">
      <div className="compare-picker">
        <label>
          <span>Candidate A</span>
          <select value={first} onChange={(event) => setFirst(event.currentTarget.value)}>
            <option value="">Choose a candidate…</option>
            {candidateOptions()}
          </select>
        </label>
        <span className="compare-picker-vs" aria-hidden="true">vs</span>
        <label>
          <span>Candidate B</span>
          <select value={second} onChange={(event) => setSecond(event.currentTarget.value)}>
            <option value="">Choose a candidate…</option>
            {candidateOptions(first)}
          </select>
        </label>
        <button type="button" className="primary-button compact" onClick={compare} disabled={!valid}>Compare</button>
      </div>
      <label className="compare-role-select">
        <span>Compare against a role (optional)</span>
        <select value={role} onChange={(event) => setRole(event.currentTarget.value)}>
          <option value="">Each candidate&rsquo;s applied role</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>{job.title}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
