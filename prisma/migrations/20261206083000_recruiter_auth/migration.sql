CREATE TABLE "RecruiterUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecruiterUser_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RecruiterSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecruiterSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecruiterUser_email_key" ON "RecruiterUser"("email");
CREATE UNIQUE INDEX "RecruiterSession_tokenHash_key" ON "RecruiterSession"("tokenHash");
CREATE INDEX "RecruiterSession_userId_idx" ON "RecruiterSession"("userId");
CREATE INDEX "RecruiterSession_expiresAt_idx" ON "RecruiterSession"("expiresAt");

ALTER TABLE "RecruiterSession"
    ADD CONSTRAINT "RecruiterSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "RecruiterUser"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
