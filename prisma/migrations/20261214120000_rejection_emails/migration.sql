-- Bulk rejection emails get their own activity type so the timeline
-- can distinguish them from interview/test messages.
ALTER TYPE "CandidateActivityType" ADD VALUE 'REJECTION_EMAIL_SENT';
