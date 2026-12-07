import { CandidateActivityType, CandidateStatus } from '@/generated/prisma/enums';

export const candidateStatusOptions = [
  { value: CandidateStatus.NEW, label: 'New' },
  { value: CandidateStatus.SHORTLISTED, label: 'Shortlisted' },
  { value: CandidateStatus.INTERVIEW_INVITED, label: 'Interview invited' },
  { value: CandidateStatus.TEST_SENT, label: 'Test sent' },
  { value: CandidateStatus.HIRED, label: 'Hired' },
  { value: CandidateStatus.REJECTED, label: 'Rejected' },
] as const;

export function isCandidateStatus(value: unknown): value is CandidateStatus {
  return typeof value === 'string' && candidateStatusOptions.some((option) => option.value === value);
}

export function candidateStatusLabel(status: CandidateStatus): string {
  return candidateStatusOptions.find((option) => option.value === status)?.label ?? status;
}

export function candidateStatusClass(status: CandidateStatus): string {
  return `candidate-status-${status.toLowerCase().replaceAll('_', '-')}`;
}

export function candidateActivityLabel(type: CandidateActivityType): string {
  switch (type) {
    case CandidateActivityType.STATUS_CHANGED:
      return 'Stage updated';
    case CandidateActivityType.INTERVIEW_EMAIL_SENT:
      return 'Interview email sent';
    case CandidateActivityType.TEST_EMAIL_SENT:
      return 'Online test email sent';
    case CandidateActivityType.REJECTION_EMAIL_SENT:
      return 'Rejection email sent';
  }
}
