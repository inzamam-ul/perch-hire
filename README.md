# PerchHire — AI Recruiting Workspace

PerchHire helps recruiters manage the hiring workflow in one place: publish jobs, collect and import PDF CVs, search candidates across roles, review AI-assisted profiles, and manage shortlist, interview, and test stages. **Rio**, the built-in recruiting assistant, answers hiring and app questions and can search the CV library in chat.

**100% free by default:** Ollama locally, or Gemini's free tier — switch via `.env` only.

Built with **Next.js 16 (App Router) + Prisma 7 + PostgreSQL (pgvector) + S3-compatible object storage**. The third project in my AI portfolio — it reuses the RAG/embedding skills from DocMind and the provider-agnostic AI client from TaskPilot, on a new stack (Next.js + AWS SDK).

## Features

- **Jobs and applications:** create job postings, publish a public careers page, and collect applications with a CV and applicant consent.
- **CV intake:** upload PDFs directly to a job or import all/selected applications from that job's applicant inbox.
- **AI screening:** extract a candidate profile, score its match to the job from 0–100 with strengths and gaps, and generate tailored interview questions.
- **Candidate management:** move candidates through New, Shortlisted, Interview invited, Test sent, Hired, and Rejected. The shortlist page keeps shortlisted candidates visible as they advance to later stages.
- **Recruiter outreach:** compose and send interview emails or online-test invitations. Sending updates the candidate stage and records an activity entry. Test links are provided by the recruiter.
- **CV library:** search across jobs using natural-language requirements. Search uses vector similarity where available and keyword matching for CVs without embeddings.
- **Rio assistant:** ask general recruiting or PerchHire questions, or request candidate matches. Rio shows its candidate-search tool call, query, result count, and an evidence-based match explanation.
- **Recruiter authentication:** protected recruiter workspace with login and sign-out. Public careers and application pages remain accessible.

## CV workflow

```
Applicant ──► public job application ──► applicant inbox ──► recruiter imports selected CVs
Recruiter ──► uploads CV PDFs directly to a job
                                      │
                                      ▼
PDF ──► text extraction ──► original PDF in S3-compatible storage
                       ├─► profile extraction ──► candidate record in PostgreSQL
                       ├─► embedding ──► semantic search with pgvector
                       └─► job-specific analysis ──► score, strengths, gaps, questions
```

## Quick start (free, local)

**Prerequisites:** Node.js 24.15+, Docker.

```bash
npm install                 # Prisma Client auto-generates (postinstall)
cp .env.example .env
npm run db:up               # PostgreSQL+pgvector :5434, Ollama :11436, Silo :9000/9001

# one-time model pulls (free)
docker exec recruiter-ollama ollama pull llama3.1:8b
docker exec recruiter-ollama ollama pull nomic-embed-text

npm run db:migrate
npm run dev                 # → http://localhost:3200
```

> **Weak machine?** Uncomment Option B in `.env` (Gemini free tier, key from aistudio.google.com) — then `docker compose up -d db minio` is enough, no Ollama needed.

## Try it

1. Sign in, then create a job with its description and requirements.
2. Upload PDF CVs directly, or open the job’s applicant inbox and import all or selected applications.
3. Open a candidate and run **AI analysis** for a job-match score, strengths, and gaps. Generate candidate-specific interview questions when useful.
4. Search the job pipeline or open **CV library** to find candidates across jobs using natural-language requirements.
5. Shortlist candidates, advance their stages, and prepare interview or online-test emails from the candidate profile. The shortlist and activity log reflect stage changes and sent messages.
6. Open **Rio** at the bottom right to ask a recruiting question or search for candidates in chat. Candidate searches show the query and search results used.

Candidate emails use Resend. Set `RESEND_API_KEY` and a verified `EMAIL_FROM` address in `.env`; test invitations use a URL supplied by the recruiter.

## Recruiter login

Run `npm run db:migrate` and `npm run db:seed` to create the demo recruiter account. The login page displays the demo credentials configured by `DEMO_EMAIL` and `DEMO_PASSWORD` (defaults: `demo@perchhire.local` / `DemoRecruiter2026!`). This public demo account can access the shared workspace, so use sample data only. Public careers and application pages remain accessible without recruiter login.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST` | `/api/jobs` | List / create jobs |
| `GET` | `/api/jobs/:id` | Job + ranked candidates |
| `GET` | `/api/jobs/:id/candidates` | List candidates and applications for a job |
| `POST` | `/api/jobs/:id/candidates` | Upload CVs (multipart `files[]`) → parse + extract + embed |
| `POST` | `/api/jobs/:id/applications/import` | Import selected applications as candidates |
| `GET` | `/api/jobs/:id/search?q=` | Semantic search within the job (pgvector cosine) |
| `POST` | `/api/jobs/:id/apply` | Public candidate application with a PDF CV |
| `GET` | `/api/candidates/search?q=` | Search the CV library across jobs |
| `POST` | `/api/candidates/chat` | Chat with Rio; invokes candidate search when needed |
| `POST` | `/api/candidates/:id/analyze` | Score vs JD + strengths/gaps (persisted) |
| `POST` | `/api/candidates/:id/questions` | Tailored interview questions |
| `PATCH` | `/api/candidates/:id/status` | Update candidate stage |
| `POST` | `/api/candidates/:id/emails` | Send interview or online-test email |
| `POST` | `/api/auth/login` | Recruiter sign-in |
| `POST` | `/api/auth/logout` | Recruiter sign-out |
| `GET` | `/api/health` | Health check (for AWS deploy) |

Ports are chosen to run side-by-side with DocMind (3000) and TaskPilot (3100).

## Storage and deployment

- CV PDFs are stored in S3-compatible object storage; extracted profiles, application data, and embeddings are stored in PostgreSQL.
- Local development uses Silo, a MinIO-compatible S3 service, configured with the `S3_*` variables in `.env.example`.
- A production deployment can use a managed PostgreSQL service with pgvector and an S3-compatible bucket. `/api/health` is available for health checks.

## Design decisions worth asking me about

- **Upload pipeline is per-file fault-tolerant:** one corrupt PDF returns its own error (HTTP 207 multi-status) and never fails the batch; embedding failure degrades to "no semantic search for that CV" instead of losing the candidate.
- **AI output is untrusted input:** structured profile, analysis, and interview-question results are validated before use. Rio uses a limited candidate-search tool rather than direct database access, and explains matches using returned candidate fields.
- **Server components query Prisma directly** (no client→API round-trip for reads); API routes are for mutations and AI actions. `router.refresh()` re-runs the server render after mutations.
- **pgvector `Unsupported` field pattern:** embeddings are written/read with raw SQL (`::vector` casts, `<=>` cosine) — same pattern I used in DocMind.
- **Prisma 7 driver adapter + globalThis singleton** so Next.js dev hot-reloads don't leak connection pools.

## Roadmap

- [x] **R1** — Job posting + CV upload pipeline (parse → extract → embed → store)
- [x] **R2** — AI scoring vs JD + strengths/gaps + ranked list
- [x] **R3** — Interview question generation + semantic search
- [ ] **R4** — Deploy on AWS (ECS + RDS + S3)
- [x] **R5** — Recruiter authentication, candidate stages, shortlist management, and interview/test email workflow
- [x] **R6** — Cross-job CV library search and Rio recruiting assistant
