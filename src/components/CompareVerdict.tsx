"use client";

import { useState } from "react";

export function CompareVerdict({
  firstId,
  secondId,
  firstName,
  secondName,
  roleJobId,
  roleTitle,
}: {
  firstId: string;
  secondId: string;
  firstName: string;
  secondName: string;
  roleJobId: string | null;
  roleTitle: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState("");
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function getVerdict() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/candidates/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: [firstId, secondId],
          ...(roleJobId ? { roleJobId } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(data?.error || `Verdict failed (${response.status})`);
      setVerdict(typeof data?.verdict === "string" ? data.verdict : "");
      setWinnerId(typeof data?.winnerId === "string" ? data.winnerId : null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const winnerName =
    winnerId === firstId
      ? firstName
      : winnerId === secondId
        ? secondName
        : null;

  return (
    <section className="panel verdict-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">AI verdict</p>
          <h2>
            Who is the stronger hire{roleTitle ? ` for ${roleTitle}` : ""}?
          </h2>
        </div>
        <button
          type="button"
          className="primary-button compact"
          onClick={() => void getVerdict()}
          disabled={busy}
        >
          {busy
            ? "Comparing…"
            : verdict
              ? "Regenerate verdict"
              : "Get AI verdict"}
        </button>
      </div>
      {!verdict && !error && !busy && (
        <p className="workflow-hint">
          {roleTitle
            ? `Both candidates will be judged against the ${roleTitle} job description — no matter which role they originally applied for.`
            : "The AI compares both profiles against their own applied roles — scores, skills, strengths, and gaps — and picks a winner with its reasoning. Pick a specific role above for a same-JD comparison."}
        </p>
      )}
      {error && (
        <p className="error-message workflow-error" role="alert">
          {error}
        </p>
      )}
      {verdict && (
        <div className="verdict-body">
          {winnerName ? (
            <p className="verdict-winner">
              Winner{roleTitle ? ` for ${roleTitle}` : ""}:{" "}
              <strong>{winnerName}</strong>
            </p>
          ) : (
            <p className="verdict-winner">
              Result: <strong>Too close to call</strong>
            </p>
          )}
          <p className="verdict-text">{verdict}</p>
          <p className="duplicate-note">
            AI verdicts are advisory — always review the full CVs before
            deciding.
          </p>
        </div>
      )}
    </section>
  );
}
