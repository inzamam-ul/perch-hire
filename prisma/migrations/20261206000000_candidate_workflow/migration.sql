CREATE TYPE "CandidateStatus" AS ENUM (
    'NEW',
    'SHORTLISTED',
    'INTERVIEW_INVITED',
    'TEST_SENT',
    'HIRED',
    'REJECTED'
);

CREATE TYPE "CandidateActivityType" AS ENUM (
    'STATUS_CHANGED',
    'INTERVIEW_EMAIL_SENT',
    'TEST_EMAIL_SENT'
);

ALTER TABLE "Candidate"
    ADD COLUMN "status" "CandidateStatus" NOT NULL DEFAULT 'NEW';

CREATE TABLE "CandidateActivity" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "type" "CandidateActivityType" NOT NULL,
    "fromStatus" "CandidateStatus",
    "toStatus" "CandidateStatus",
    "recipient" TEXT,
    "subject" TEXT,
    "body" TEXT,
    "link" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CandidateActivity_candidateId_createdAt_idx"
    ON "CandidateActivity"("candidateId", "createdAt");

ALTER TABLE "CandidateActivity"
    ADD CONSTRAINT "CandidateActivity_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
