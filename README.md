# PerchHire — AI-Powered Recruiting Platform

**Upload CVs → AI extracts structured profiles → scores every candidate against the job description → ranks, compares, and advances them through the hiring pipeline — with a conversational AI assistant that can do it in chat.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://www.prisma.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql)](https://github.com/pgvector/pgvector)
[![AI](https://img.shields.io/badge/AI-Gemini%20free%20tier%20%2F%20Ollama-6865d9)](https://aistudio.google.com)
[![Storage](https://img.shields.io/badge/Storage-S3--compatible%20%28MinIO%29-C43C00?logo=amazonaws)](https://min.io)
[![Live demo](https://img.shields.io/badge/Live%20demo-perch--hire.vercel.app-2ea98a)](https://perch-hire.vercel.app)

**🚀 Live demo: [perch-hire.vercel.app](https://perch-hire.vercel.app)** — sign in with `demo@perchhire.local` / `DemoRecruiter2026!` to explore a seeded workspace (10 jobs, 52 CVs, pre-computed AI scores).

PerchHire is a full recruiting workspace: publish jobs on a public careers page, collect applications with a CV and consent, screen candidates with AI, and move them from New → Shortlisted → Interview → Test → Hired or Rejected — with semantic search across the whole CV library and a built-in AI assistant, **Rio**, that searches, compares, and updates candidates from a chat box.

Built end-to-end on a **100% free stack**: Google's Gemini free tier (or a fully local Ollama setup — switch via `.env` only, no code changes).

## See it in action

**Live:** [perch-hire.vercel.app](https://perch-hire.vercel.app) — demo login `demo@perchhire.local` / `DemoRecruiter2026!`

| Dashboard & job pipeline | AI CV screening scores |
|---|---|
| ![Overview](screenshots/overview.png) | ![Job pipeline](screenshots/job-pipeline.png) |

| Semantic CV search | Side-by-side AI comparison |
|---|---|
| ![CV library search](screenshots/cv-search.png) | ![Compare](screenshots/compare.png) |

| Pipeline analytics | Rio — AI recruiting assistant |
|---|---|
| ![Analytics](screenshots/analytics.png) | ![Rio assistant](screenshots/rio.png) |

## What it does

- **Job posting & public careers page** — create a job with description and requirements; applicants submit a PDF CV through a consent-gated public form.
- **Applicant inbox** — imported or uploaded CVs land in a per-job inbox; import one, selected, or all with one click.
- **AI CV screening** — parses each PDF, extracts a structured profile (skills, experience, education), then scores the candidate 0–100 against the job description with cited **strengths** and **gaps**, plus tailored interview questions. One click scores a whole pipeline.
- **Semantic CV search** — natural-language requirements matched against CV embeddings with pgvector (cosine similarity), with automatic keyword fallback for unindexed CVs.
- **Rio, the recruiting assistant** — a real tool-calling agent: search the CV library, compare two or three named candidates side by side, and bulk-move candidates between stages — with safety filters (a filter is always required, hard cap of 20 per update) and an activity log entry for every change.
- **Candidate pipeline** — stage workflow with a full activity timeline (stage changes, sent emails, AI analyses).
- **Recruiter outreach** — interview and online-test invitation emails via Resend; bulk rejection with AI-written, polite feedback.
- **Duplicate detection** — flags duplicate candidates by identical email or ≥92% CV embedding similarity.
- **Side-by-side comparison** — two profiles with an AI verdict on the stronger hire, optionally judged against one chosen role instead of their applied roles.
- **Analytics** — pipeline funnel and AI-score distribution per job and across the workspace.
- **Recruiter authentication** — scrypt-hashed passwords, server-side sessions, protected workspace; careers and application pages stay public.

## AI architecture highlights

- **RAG pipeline**: PDF → text extraction → structured profile via LLM → 768-dim embeddings → pgvector semantic search — the same pattern powers search, duplicate detection, and Rio's candidate-search tool.
- **Tool-calling agent**: Rio uses three bounded tools (search / compare / bulk-update) rather than raw database access, validates every tool argument, and explains its matches with evidence from returned fields.
- **Untrusted-input handling**: all AI output (profiles, scores, questions, verdicts) is validated before use; CV text is treated as data, never instructions.
- **Graceful degradation**: one corrupt PDF fails only that file (HTTP 207 multi-status); an unavailable embedding provider degrades a search to keyword matching instead of losing candidates.

## Tech stack

**Next.js 16 (App Router, React 19) · Prisma 7 · PostgreSQL + pgvector · S3-compatible storage (MinIO/Silo) · OpenAI-compatible AI client (Gemini / Ollama) · AWS SDK · Resend · Docker · scrypt auth**

Server components query Prisma directly (no client→API round-trip for reads); API routes handle mutations and AI actions; `router.refresh()` re-runs the server render after changes.

## Quick start

**Prerequisites:** Node.js 24.15+, Docker.

```bash
npm install                 # Prisma Client auto-generates (postinstall)
cp .env.example .env
npm run db:up               # PostgreSQL+pgvector :5434, Ollama :11436, MinIO :9000

# Option A (default, free & local) — pull models once:
docker exec recruiter-ollama ollama pull llama3.1:8b
docker exec recruiter-ollama ollama pull nomic-embed-text

# Option B (free tier, cloud) — uncomment Option B in .env, add a key from
# https://aistudio.google.com — no Ollama needed.

npm run db:migrate
npm run db:seed             # demo workspace: 10 jobs, 52 CVs, pre-computed scores
npm run dev                 # → http://localhost:3200
```

Sign in with `demo@perchhire.local` / `DemoRecruiter2026!` — or use the live deployment at [perch-hire.vercel.app](https://perch-hire.vercel.app).

## Try the workflow

1. Create a job, or open a seeded one, and upload PDF CVs — or open the **applicant inbox** and import applications.
2. Run **AI analysis** on a candidate for a job-match score, strengths, and gaps; generate interview questions.
3. Search the pipeline semantically, or open the **CV library** to search across all jobs in natural language.
4. **Compare** two candidates side by side and ask the AI for a verdict.
5. Shortlist, advance stages, and send interview/test emails; review funnel and score **analytics**.
6. Ask **Rio**: _"Find me senior React candidates and shortlist the ones scored above 80"_ — watch the tool call, the results, and the stage updates with activity-log entries.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST` | `/api/jobs` | List / create jobs |
| `GET` | `/api/jobs/:id` | Job + ranked candidates |
| `GET` | `/api/jobs/:id/candidates` | Candidates and applications |
| `POST` | `/api/jobs/:id/candidates` | Upload CVs (multipart `files[]`) → parse + extract + embed |
| `POST` | `/api/jobs/:id/applications/import` | Import applications as candidates |
| `GET` | `/api/jobs/:id/search?q=` | Semantic search within the job |
| `POST` | `/api/jobs/:id/apply` | Public candidate application |
| `GET` | `/api/candidates/search?q=` | Search the CV library across jobs |
| `POST` | `/api/candidates/chat` | Chat with Rio (tool-calling agent) |
| `POST` | `/api/candidates/:id/analyze` | Score vs JD + strengths/gaps |
| `POST` | `/api/candidates/:id/questions` | Tailored interview questions |
| `PATCH` | `/api/candidates/:id/status` | Update candidate stage |
| `POST` | `/api/candidates/:id/emails` | Send interview / test email |
| `POST` | `/api/jobs/:id/analyze-all` | Bulk-score unscored candidates |
| `POST` | `/api/jobs/:id/bulk-reject` | Bulk reject with AI feedback emails |
| `GET` | `/api/candidates/:id/duplicates` | Duplicate detection |
| `POST` | `/api/candidates/compare` | AI verdict (optional role-scoped) |
| `POST` | `/api/auth/login` · `POST /api/auth/logout` | Recruiter sign-in / sign-out |
| `GET` | `/api/health` | Health check |

## Engineering decisions worth asking about

- **Per-file fault tolerance in the upload pipeline** — one bad PDF returns its own error (HTTP 207 multi-status) and never fails the batch; embedding failure degrades to "no semantic search for that CV" instead of losing the candidate.
- **pgvector `Unsupported` field pattern** — embeddings are written/read with raw SQL (`::vector` casts, `<=>` cosine operator) alongside the Prisma schema.
- **Prisma 7 driver adapter + globalThis singleton** — connection pools survive Next.js dev hot-reloads without leaking.
- **Bounded AI agency** — Rio's bulk updates require an explicit filter, cap at 20 candidates, write a `CandidateActivity` row per change, and report exactly what changed — convenience without runaway rewrites.

## Roadmap

- [x] Job posting + CV upload pipeline (parse → extract → embed → store)
- [x] AI scoring vs JD + strengths/gaps + ranked list
- [x] Interview questions + semantic search
- [x] Recruiter auth, candidate stages, shortlist, email workflow
- [x] Cross-job CV library + Rio assistant with tool calling
- [x] Bulk scoring, analytics, bulk rejection, duplicate detection, role-scoped comparison
- [ ] Deploy on AWS (ECS + RDS + S3)
