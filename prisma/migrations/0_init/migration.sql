CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "requirements" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "skills" TEXT[],
    "yearsExp" DOUBLE PRECISION,
    "education" TEXT,
    "score" INTEGER,
    "summary" TEXT,
    "strengths" TEXT[],
    "gaps" TEXT[],
    "embedding" vector(768),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Candidate_jobId_idx" ON "Candidate"("jobId");

ALTER TABLE "Candidate"
    ADD CONSTRAINT "Candidate_jobId_fkey"
    FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
