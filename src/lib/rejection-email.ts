import { chatJson } from '@/lib/ai';

interface RejectionEmailDraft {
  subject?: string;
  body?: string;
}

const REJECTION_PROMPT = `You are a kind, professional recruiter writing a polite rejection email.
Return ONLY a JSON object: {"subject": string, "body": string}
- Thank the candidate for applying and say they were not selected for this role.
- If gaps are listed, weave in exactly ONE gentle, constructive note — never harsh, never a list.
- Keep the door open for future roles. 4–6 short sentences total.
- No Markdown, no placeholders. Sign off as "Recruiting team".`;

function fallbackEmail(name: string, jobTitle: string): { subject: string; body: string } {
  return {
    subject: `Update on your application — ${jobTitle}`,
    body: `Hi ${name},\n\nThank you for applying for the ${jobTitle} role and for the time you put into your application. After careful review, we have decided not to move forward with your application this time.\n\nThis was not an easy decision, and it does not reflect on your overall potential. We would be glad to hear from you again for future roles that match your profile.\n\nWe wish you every success in your search.\n\nBest regards,\nRecruiting team`,
  };
}

/** Draft a polite, personal rejection email; falls back to a template when the AI output is unusable. */
export async function writeRejectionEmail(options: {
  candidateName: string | null;
  jobTitle: string;
  gaps: string[];
}): Promise<{ subject: string; body: string }> {
  const name = options.candidateName?.trim() || 'there';
  const fallback = fallbackEmail(name, options.jobTitle);

  const result = await chatJson<RejectionEmailDraft>(
    REJECTION_PROMPT,
    `Job: ${options.jobTitle}\nCandidate name: ${name}\nGaps from AI screening: ${options.gaps.slice(0, 3).join('; ') || 'none listed'}`,
    500,
  );
  if (!result || typeof result.subject !== 'string' || typeof result.body !== 'string') return fallback;

  const subject = result.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
  const body = result.body.trim().slice(0, 5000);
  if (!subject || !body) return fallback;
  return { subject, body };
}
