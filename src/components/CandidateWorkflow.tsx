'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CandidateActivityType, CandidateStatus } from '@/generated/prisma/enums';
import {
  candidateActivityLabel,
  candidateStatusLabel,
  candidateStatusOptions,
  isCandidateStatus,
} from '@/lib/candidate-status';

interface Activity {
  id: string;
  type: CandidateActivityType;
  fromStatus: CandidateStatus | null;
  toStatus: CandidateStatus | null;
  recipient: string | null;
  subject: string | null;
  body: string | null;
  link: string | null;
  createdAt: string;
}

interface Props {
  candidateId: string;
  candidateName: string;
  candidateEmail: string | null;
  jobTitle: string;
  initialStatus: CandidateStatus;
  initialActivities: Activity[];
  emailConfigured: boolean;
}

type EmailType = 'interview' | 'test';

export function CandidateWorkflow({
  candidateId,
  candidateName,
  candidateEmail,
  jobTitle,
  initialStatus,
  initialActivities,
  emailConfigured,
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [activities, setActivities] = useState(initialActivities);
  const [emailType, setEmailType] = useState<EmailType | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [testUrl, setTestUrl] = useState('');
  const [busy, setBusy] = useState<'status' | 'email' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function openEmail(type: EmailType) {
    const name = candidateName || 'there';
    setEmailType(type);
    setError('');
    setNotice('');
    setTestUrl('');
    setSubject(type === 'interview' ? `Interview invitation — ${jobTitle}` : `Online assessment — ${jobTitle}`);
    setMessage(type === 'interview'
      ? `Hi ${name},\n\nThank you for your interest in the ${jobTitle} role. We’d like to invite you to an interview. Please reply with a few times that work for you.\n\nBest,\nRecruiting team`
      : `Hi ${name},\n\nThank you for your interest in the ${jobTitle} role. Please complete the online assessment using the link below. Reply to this email if you have any questions.\n\nBest,\nRecruiting team`);
  }

  async function updateStatus(value: string) {
    if (!isCandidateStatus(value) || value === status) return;
    setBusy('status');
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/candidates/${candidateId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: value }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Could not update stage (${response.status})`);
      setStatus(data.status);
      if (data.activity) setActivities((current) => [data.activity, ...current]);
      setNotice('Candidate stage updated.');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function sendEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailType || busy) return;
    setBusy('email');
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/candidates/${candidateId}/emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: emailType, subject, body: message, testUrl }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Could not send email (${response.status})`);
      setStatus(data.status);
      setActivities((current) => [data.activity, ...current]);
      setEmailType(null);
      setNotice(`Email sent to ${candidateEmail}.`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel workflow-panel">
      <div className="panel-heading workflow-heading">
        <div><p className="eyebrow">Hiring workflow</p><h2>Manage candidate</h2></div>
        <span className={`candidate-status ${status.toLowerCase().replaceAll('_', '-')}`}>{candidateStatusLabel(status)}</span>
      </div>
      <div className="workflow-body">
        <div className="workflow-controls">
          <label className="stage-control">
            <span>Candidate stage</span>
            <select value={status} onChange={(event) => updateStatus(event.currentTarget.value)} disabled={busy !== null}>
              {candidateStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <div className="workflow-email-actions">
            <button type="button" className="secondary-button" onClick={() => openEmail('interview')} disabled={!candidateEmail || busy !== null}>Prepare interview email</button>
            <button type="button" className="primary-button compact" onClick={() => openEmail('test')} disabled={!candidateEmail || busy !== null}>Send test link</button>
          </div>
          {!candidateEmail && <p className="workflow-hint">Add a candidate email address before sending messages.</p>}
          {candidateEmail && !emailConfigured && <p className="workflow-hint">Configure RESEND_API_KEY and EMAIL_FROM in .env to enable sending.</p>}
          {notice && <p className="workflow-notice" role="status">{notice}</p>}
          {error && <p className="error-message workflow-error" role="alert">{error}</p>}
        </div>

        {emailType && (
          <form className="workflow-email-form" onSubmit={sendEmail}>
            <div className="workflow-form-heading">
              <div><p className="eyebrow">{emailType === 'interview' ? 'Interview invitation' : 'Assessment invitation'}</p><h3>Email to {candidateEmail}</h3></div>
              <button type="button" className="text-button" onClick={() => setEmailType(null)} disabled={busy !== null}>Cancel</button>
            </div>
            {emailType === 'test' && (
              <label><span>Online test URL</span><input type="url" value={testUrl} onChange={(event) => setTestUrl(event.currentTarget.value)} required placeholder="https://assessment.example.com/..." /></label>
            )}
            <label><span>Subject</span><input value={subject} onChange={(event) => setSubject(event.currentTarget.value)} required maxLength={200} /></label>
            <label><span>Message</span><textarea value={message} onChange={(event) => setMessage(event.currentTarget.value)} required maxLength={5000} rows={6} /></label>
            <button className="primary-button compact" disabled={busy !== null || !emailConfigured}>
              {busy === 'email' ? 'Sending…' : 'Send email'}
            </button>
          </form>
        )}

        <div className="workflow-activity">
          <div className="activity-heading"><h3>Activity</h3><span>{activities.length}</span></div>
          {activities.length === 0 ? (
            <p className="workflow-hint">Stage changes and sent emails will appear here.</p>
          ) : (
            <ol className="activity-list">
              {activities.map((activity) => (
                <li key={activity.id} className="activity-item">
                  <span className={`activity-dot ${activity.type.toLowerCase().replaceAll('_', '-')}`} />
                  <div className="activity-content">
                    <div className="activity-meta"><strong>{candidateActivityLabel(activity.type)}</strong><time>{new Date(activity.createdAt).toLocaleString()}</time></div>
                    {activity.type === CandidateActivityType.STATUS_CHANGED && activity.fromStatus && activity.toStatus && (
                      <p>{candidateStatusLabel(activity.fromStatus)} <span aria-hidden="true">→</span> {candidateStatusLabel(activity.toStatus)}</p>
                    )}
                    {activity.subject && <p className="activity-subject">{activity.subject}</p>}
                    {activity.recipient && <p className="activity-recipient">To {activity.recipient}</p>}
                    {activity.body && <details><summary>View message</summary><p className="activity-message">{activity.body}</p></details>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
