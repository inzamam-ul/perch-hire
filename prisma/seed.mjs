import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { Client } from 'pg';

/* eslint-disable no-console */

// ---------------------------------------------------------------------------
// Demo recruiter account
// ---------------------------------------------------------------------------

const email = (process.env.DEMO_EMAIL || 'demo@perchhire.local').trim().toLowerCase();
const password = process.env.DEMO_PASSWORD || 'DemoRecruiter2026!';
const name = process.env.DEMO_NAME || 'Demo Recruiter';

if (password.length < 12) {
  throw new Error('DEMO_PASSWORD must be at least 12 characters');
}

const salt = randomBytes(16);
const passwordHash = `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;

// ---------------------------------------------------------------------------
// Demo dataset: 10 jobs × ~5 candidates = 52 candidates (incl. 2 planted
// duplicates). Lives in seed-data.json WITH precomputed nomic-embed-text
// embeddings, so semantic search and duplicate detection work immediately —
// no AI provider needed at seed time.
// Re-running is safe: seed jobs (matched by title) are replaced, your own data
// is untouched. Set SEED_EMBEDDINGS=1 to re-embed every CV with your configured
// provider instead of the bundled vectors (do this when EMBED_MODEL is Gemini).
// ---------------------------------------------------------------------------

const STAGE_ORDER = ['NEW', 'SHORTLISTED', 'INTERVIEW_INVITED', 'TEST_SENT', 'HIRED'];

const { jobs: SEED_JOBS } = JSON.parse(
  readFileSync(new URL('./seed-data.json', import.meta.url), 'utf8'),
);

/** Activities that explain how a candidate reached their current stage. */
function buildActivities(candidate, hasRejectionType) {
  const activities = [];
  const stageIndex = STAGE_ORDER.indexOf(candidate.status);
  const baseTime = new Date(candidate.createdAt).getTime();

  if (stageIndex > 0) {
    // Walk the pipeline: NEW → SHORTLISTED → … → current stage.
    for (let step = 1; step <= stageIndex; step += 1) {
      activities.push({
        type: 'STATUS_CHANGED',
        fromStatus: STAGE_ORDER[step - 1],
        toStatus: STAGE_ORDER[step],
        createdAt: new Date(baseTime + step * 60 * 60 * 1000),
      });
    }
    if (candidate.status === 'INTERVIEW_INVITED' || candidate.status === 'TEST_SENT' || candidate.status === 'HIRED') {
      activities.push({
        type: 'INTERVIEW_EMAIL_SENT',
        fromStatus: 'SHORTLISTED',
        toStatus: 'INTERVIEW_INVITED',
        recipient: candidate.email,
        subject: 'Interview invitation — next steps',
        body: `Hi ${candidate.name?.split(' ')[0] || 'there'},\n\nThank you for your interest. We would like to invite you to an interview. Please reply with a few times that work for you.\n\nBest,\nRecruiting team`,
        createdAt: new Date(baseTime + 3 * 60 * 60 * 1000),
      });
    }
    if (candidate.status === 'TEST_SENT' || candidate.status === 'HIRED') {
      activities.push({
        type: 'TEST_EMAIL_SENT',
        fromStatus: 'INTERVIEW_INVITED',
        toStatus: 'TEST_SENT',
        recipient: candidate.email,
        subject: 'Online assessment — please complete',
        body: `Hi ${candidate.name?.split(' ')[0] || 'there'},\n\nPlease complete the online assessment using the link below.\n\nBest,\nRecruiting team`,
        link: 'https://assessment.example.com/take/demo',
        createdAt: new Date(baseTime + 5 * 60 * 60 * 1000),
      });
    }
  }

  if (candidate.status === 'REJECTED') {
    activities.push({
      type: 'STATUS_CHANGED',
      fromStatus: 'NEW',
      toStatus: 'REJECTED',
      createdAt: new Date(baseTime + 60 * 60 * 1000),
    });
    if (hasRejectionType && Math.random() < 0.5) {
      activities.push({
        type: 'REJECTION_EMAIL_SENT',
        fromStatus: 'NEW',
        toStatus: 'REJECTED',
        recipient: candidate.email,
        subject: 'Update on your application',
        body: `Hi ${candidate.name?.split(' ')[0] || 'there'},\n\nThank you for applying. After careful review, we have decided not to move forward this time. We would be glad to hear from you again for future roles.\n\nBest regards,\nRecruiting team`,
        createdAt: new Date(baseTime + 2 * 60 * 60 * 1000),
      });
    }
  }

  return activities;
}

/** Optional: re-embed seeded CVs with the configured provider (overwrites bundled vectors). */
async function embedSeededCandidates(client) {
  const baseURL = (process.env.AI_BASE_URL || 'http://localhost:11436/v1').replace(/\/$/, '');
  const embedModel = process.env.EMBED_MODEL || 'nomic-embed-text';
  const apiKey = process.env.AI_API_KEY || 'ollama';
  const { rows } = await client.query(
    `SELECT c."id", c."rawText" FROM "Candidate" c
     JOIN "Job" j ON j."id" = c."jobId"
     WHERE j."title" = ANY($1)`,
    [SEED_JOBS.map((job) => job.title)],
  );
  console.log(`Re-embedding ${rows.length} seeded CVs via ${baseURL} (${embedModel})…`);
  let embedded = 0;
  for (const row of rows) {
    try {
      const response = await fetch(`${baseURL}/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: embedModel,
          input: row.rawText.slice(0, 4000),
          ...(embedModel.includes('gemini') ? { dimensions: 768 } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      const vector = data?.data?.[0]?.embedding;
      if (!response.ok || !Array.isArray(vector) || vector.length !== 768) {
        throw new Error(`unexpected embedding response (status ${response.status}, dims ${Array.isArray(vector) ? vector.length : 'n/a'})`);
      }
      await client.query('UPDATE "Candidate" SET embedding = $1::vector WHERE id = $2', [JSON.stringify(vector), row.id]);
      embedded += 1;
      if (embedded % 10 === 0) console.log(`  …${embedded}/${rows.length}`);
    } catch (error) {
      console.warn(`  embedding failed for candidate ${row.id}: ${error.message} — skipping the rest`);
      break;
    }
  }
  console.log(`Embeddings done: ${embedded}/${rows.length}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const client = new Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();

  // 1) Demo recruiter account
  await client.query(
    `INSERT INTO "RecruiterUser" ("id", "email", "name", "passwordHash")
     VALUES ($1, $2, $3, $4)
     ON CONFLICT ("email")
     DO UPDATE SET "name" = EXCLUDED."name", "passwordHash" = EXCLUDED."passwordHash"`,
    [randomUUID(), email, name, passwordHash],
  );
  console.log(`Demo recruiter account ready: ${email}`);

  // 2) Check whether the rejection-email activity type exists yet
  const { rows: enumRows } = await client.query(
    `SELECT e.enumlabel FROM pg_enum e
     JOIN pg_type t ON t.oid = e.enumtypid
     WHERE t.typname = 'CandidateActivityType'`,
  );
  const hasRejectionType = enumRows.some((row) => row.enumlabel === 'REJECTION_EMAIL_SENT');
  if (!hasRejectionType) {
    console.warn('Note: REJECTION_EMAIL_SENT is missing from the database — run `npx prisma migrate dev` to enable seeded rejection-email activities.');
  }

  // 3) Replace previous seed data (candidates + activities cascade with jobs)
  const seedTitles = SEED_JOBS.map((job) => job.title);
  const deleted = await client.query('DELETE FROM "Job" WHERE "title" = ANY($1)', [seedTitles]);
  if (deleted.rowCount) console.log(`Replaced ${deleted.rowCount} previously seeded job(s).`);

  // 4) Insert jobs + candidates (with bundled embeddings) + activities
  let candidateCount = 0;
  let activityCount = 0;

  for (const job of SEED_JOBS) {
    await client.query(
      `INSERT INTO "Job" ("id", "title", "description", "requirements", "createdAt")
       VALUES ($1, $2, $3, $4, $5)`,
      [job.id, job.title, job.description, job.requirements, new Date(job.createdAt)],
    );

    for (const candidate of job.candidates) {
      await client.query(
        `INSERT INTO "Candidate" (
           "id", "jobId", "fileName", "fileKey", "rawText",
           "name", "email", "skills", "yearsExp", "education",
           "score", "summary", "strengths", "gaps", "status", "createdAt", "embedding"
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::vector)`,
        [
          candidate.id, job.id, candidate.fileName, candidate.fileKey, candidate.rawText,
          candidate.name, candidate.email, candidate.skills, candidate.yearsExp, candidate.education,
          candidate.score, candidate.summary, candidate.strengths, candidate.gaps, candidate.status,
          new Date(candidate.createdAt),
          candidate.embedding ? JSON.stringify(candidate.embedding) : null,
        ],
      );
      candidateCount += 1;

      for (const activity of buildActivities(candidate, hasRejectionType)) {
        await client.query(
          `INSERT INTO "CandidateActivity" (
             "id", "candidateId", "type", "fromStatus", "toStatus",
             "recipient", "subject", "body", "link", "createdAt"
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            randomUUID(), candidate.id, activity.type, activity.fromStatus ?? null, activity.toStatus ?? null,
            activity.recipient ?? null, activity.subject ?? null, activity.body ?? null,
            activity.link ?? null, activity.createdAt,
          ],
        );
        activityCount += 1;
      }
    }
  }

  const scored = SEED_JOBS.flatMap((job) => job.candidates).filter((candidate) => candidate.score !== null).length;
  const withEmbeddings = SEED_JOBS.flatMap((job) => job.candidates).filter((candidate) => candidate.embedding).length;
  console.log(`Seeded ${SEED_JOBS.length} jobs, ${candidateCount} candidates (${scored} pre-scored, ${withEmbeddings} with embeddings), ${activityCount} activity records.`);
  console.log('Includes 2 planted duplicate applications (same email, different jobs) for duplicate detection.');

  // 5) Optional: re-embed with your configured provider (e.g. when EMBED_MODEL is Gemini)
  if (process.env.SEED_EMBEDDINGS === '1') {
    await embedSeededCandidates(client);
  } else {
    console.log('Bundled nomic-embed-text vectors inserted — semantic search works out of the box with the default Ollama setup.');
    console.log('Using Gemini embeddings instead? Run `SEED_EMBEDDINGS=1 npm run db:seed` once to re-embed with your provider.');
  }
} finally {
  await client.end();
}
