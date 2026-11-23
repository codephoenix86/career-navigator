# Comprehensive Technical Audit & Minor-Project Baseline Comparison

## 1. Executive Summary

This technical audit provides a rigorous, code-level analysis of the **Career Navigator (Internship Portal)** repository as of November 2026. The evaluation compares the actual implementation against the submitted minor-project documentation (*"Smart Internship Portal with Multi-Role Management, Skill Matching, Course Recommendation and Integrated Assessment"*, April 2026, IIIT Sonepat).

The previous minor project established a functional baseline for authentication, role routing, recruiter job postings, student applications, and basic course authoring. However, significant architectural weaknesses, performance bottlenecks, unhandled edge cases, and pervasive mock data were identified:

- **Major Discrepancy in AI/ML:** No machine learning, NLP, or semantic vector matching exists. Resume parsing is a no-op stub returning empty arrays, and skill-matching routines are fragmented into three conflicting implementations.
- **Mentor Role Incomplete:** Outside of course and live session CRUD, the mentor experience (trainings, student progress, assignments, direct messaging) is driven completely by in-memory mock fixtures.
- **Architectural Bottlenecks:** Web scraping executes synchronously on search requests, issuing 12 HTTP requests directly to `internshala.com` without caching. File uploads are stored on the local container disk, which is wiped on cloud container restarts.
- **Zero Test Coverage:** No automated tests exist on the backend; the frontend has only a single placeholder test (`expect(true).toBe(true)`).

---

## 2. Existing Repository Architecture

The project is structured as a two-tier monorepo without a root workspace configuration:

```text
career-navigator/
├── client/                     # Vite + React Single-Page Application (SPA)
│   ├── src/
│   │   ├── components/         # Radix UI primitives, shared layouts, role widgets
│   │   ├── constants/          # Static mocks, navigation definitions
│   │   ├── contexts/           # AuthContext (JWT + user state)
│   │   ├── pages/              # Role-partitioned route screens (students/, recruiter/, mentor/)
│   │   ├── services/           # Axios HTTP service wrappers
│   │   └── types/              # Client TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── server/                     # Node.js + Express 5 REST API
│   ├── src/
│   │   ├── config/             # DB connection, env loader, multer disk storage
│   │   ├── controllers/        # Express route handlers
│   │   ├── middleware/         # Auth verification, Zod validation
│   │   ├── models/             # Mongoose schemas (Unified User, Job, Course, etc.)
│   │   ├── routes/             # Express router declarations
│   │   ├── services/           # Business logic & external scraping
│   │   ├── utils/              # Hash, token, deterministic score generators
│   │   └── validators/         # Zod schemas for request validation
│   ├── package.json
│   └── tsconfig.json
└── docs/                       # Architectural diagrams & specifications
```

### Architectural Tier Breakdown

1. **Presentation Tier (Client):** React 18 SPA bundled with Vite, styled using Tailwind CSS and Radix UI primitives (`shadcn/ui`). Routing is managed via React Router v6 using nested dashboard layouts. Server state management is mixed: `@tanstack/react-query` is configured in `App.tsx` but largely bypassed in favor of raw `useState` and `useEffect` patterns.
2. **Application Tier (Server):** Node.js runtime running Express 5 (`^5.2.1`) in ES Module mode (`"type": "module"`). Follows a Controller → Service → Model pattern with Zod schema validation middleware.
3. **Data Tier (Persistence):** MongoDB managed through Mongoose v9 (`^9.3.2`). Relies on a unified `User` model with sparse fields for role discrimination.
4. **External Services Tier:** Google OAuth 2.0 PKCE exchange (via `arctic`) and public web scraping of Internshala (via `axios` + `cheerio`).

---

## 3. Technology Stack & Environment Details

| Component | Technology | Version | Purpose / Deployment |
| --- | --- | --- | --- |
| **Frontend Framework** | React | `^18.3.1` | UI presentation layer |
| **Frontend Language** | TypeScript | `^5.8.3` | Client type safety |
| **Build Tool** | Vite | `^5.4.19` | HMR dev server & production bundling |
| **Styling & Components** | Tailwind CSS + Radix UI | `^3.4.17` / `^1.1.x` | Responsive headless UI system |
| **Server State** | TanStack Query | `^5.83.0` | Client cache & data synchronization |
| **HTTP Client** | Axios | `^1.13.6` | REST API communication with interceptors |
| **Backend Runtime** | Node.js | `>=20.x` | Server-side JavaScript runtime |
| **Backend Framework** | Express.js | `^5.2.1` | HTTP routing & REST API framework |
| **Backend Language** | TypeScript | `^5.8.3` | Server type safety (run with `tsx`) |
| **Database** | MongoDB Atlas | MongoDB 7.x | Cloud document database |
| **ODM** | Mongoose | `^9.3.2` | Object-Document Mapping |
| **Password Hashing** | Argon2 | `^0.44.0` | Argon2id password hashing |
| **Authentication** | JWT (`jsonwebtoken`) | `^9.0.3` | Stateless access & refresh tokens |
| **OAuth 2.0** | Arctic | `^3.7.0` | Google OAuth with PKCE flow |
| **Validation** | Zod | `^3.25.76` (C) / `^4.3.6` (S) | Request payload & schema validation |
| **File Handling** | Multer | `^2.1.1` | Multipart file upload handling |
| **HTML Parsing** | Cheerio | `^1.2.0` | Web scraping of external listings |
| **Frontend Host** | Vercel | Production | CDN edge distribution |
| **Backend Host** | Render | Production | Managed web service container |

---

## 4. Detailed Feature Audit & Minor-Project Comparison

Every feature reported in the minor-project report (`report.pdf`) and existing codebase is classified into one of five statuses:

- **`IMPLEMENTED`**: Working end-to-end implementation verified in code.
- **`PARTIALLY IMPLEMENTED`**: Functional in part, but missing persistence, backend routes, or UI wiring.
- **`BROKEN`**: Code exists but fails during execution or suffers from logical/mathematical flaws.
- **`MISSING`**: Documented in the report or UI mocks, but entirely absent from the codebase.
- **`NEEDS VALIDATION`**: Implementation exists but requires integration testing to verify edge cases.

### Comprehensive Feature Matrix

| Domain | Feature / Claim | Documented Claim (PDF) | Actual Repository Implementation | Status | Code Reference |
| --- | --- | --- | --- | --- | --- |
| **Auth** | Local Register & Login | Argon2id hashing, dual JWT token rotation | Fully implemented with Argon2id, 15m access token, 7d refresh token | `IMPLEMENTED` | `server/src/services/auth.service.ts` |
| **Auth** | Google OAuth 2.0 | Social login with PKCE via Arctic | Functional PKCE authorization code exchange and user provisioning | `IMPLEMENTED` | `server/src/services/google-oauth.service.ts` |
| **Auth** | Token Storage & Transport | "HttpOnly cookies to prevent XSS" (p. 14) | Server sets cookies, but client reads and stores accessToken in `localStorage` | `BROKEN` | `client/src/contexts/AuthContext.tsx#L96`, `server/src/controllers/auth.controller.ts#L36` |
| **Auth** | Role-Based Access Control | Guarded routes for Student, Recruiter, Mentor | `authenticate` and `authorize` middleware enforce route protection | `IMPLEMENTED` | `server/src/middleware/auth.middleware.ts#L106` |
| **Student** | Profile Management | Edit profile, skills, education, social links | GET/PATCH `/api/student/profile` updates User document | `IMPLEMENTED` | `server/src/services/student-profile.service.ts#L48` |
| **Student** | Resume Upload | Multipart upload of PDF/Word resumes | Uploads to local server disk (`uploads/resumes/`) | `PARTIALLY IMPLEMENTED` | `server/src/config/upload.config.ts#L15` |
| **Student** | NLP Resume Parsing | "NLP-Based Resume Parsing to extract skills, education" (p. 18, 27) | No NLP library installed; `parseResumeStub` returns hardcoded empty arrays | `MISSING` | `server/src/services/student-profile.service.ts#L170` |
| **Student** | Internship Discovery | Search & filter persisted and scraped jobs | Aggregates DB jobs and live Internshala scrapes | `IMPLEMENTED` | `client/src/services/combinedInternships.service.ts#L40` |
| **Student** | Skill-Based Matching | Overlap scoring of student skills vs. job skills | 3 conflicting implementations (case-sensitive, clamped, inverted) | `BROKEN` | `server/src/services/match.service.ts`, `server/src/utils/match-score.utils.ts`, `client/src/pages/students/RecommendedInternships.tsx#L12` |
| **Student** | Course Recommendations | Suggest published courses based on missing skills | Query published courses by intersecting missing skills | `PARTIALLY IMPLEMENTED` | `server/src/services/match.service.ts#L56`, `client/src/services/matchService.ts` (dead code) |
| **Student** | Application Submission | Apply to active internship openings | Creates `Application` document, prevents duplicates | `IMPLEMENTED` | `server/src/services/student-application.service.ts#L16` |
| **Student** | Application Tracking | Kanban tracker (Applied, Screening, Interview, Offer, Rejected) | KanbanBoard renders live application statuses from DB | `IMPLEMENTED` | `client/src/pages/students/Applications.tsx#L20` |
| **Student** | Skill Evaluation Quizzes | Timed assessment console generating skill scores | Front-end exam UI works, but questions are static and results are never saved to DB | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/SkillEvaluation.tsx#L82`, `server/src/services/student-content.service.ts#L26` |
| **Student** | Skill Learning Roadmap | Interactive roadmap with task completion | User toggles roadmap tasks; saved on User document | `IMPLEMENTED` | `server/src/services/student-content.service.ts#L148` |
| **Student** | Course Catalog & Enrollment | Browse published courses, enroll, track progress | Browse & enroll work, but no endpoint exists to complete modules or track progress | `PARTIALLY IMPLEMENTED` | `server/src/controllers/student-course.controller.ts#L40` |
| **Student** | Live Sessions Join | Browse available sessions and join | Fetches active sessions, reveals join URL on submit | `IMPLEMENTED` | `server/src/controllers/live-session.controller.ts#L14` |
| **Student** | Public Peer Networking | View student profiles, send friend requests | Follow/friend system functional on backend and directory | `IMPLEMENTED` | `server/src/controllers/connection.controller.ts#L22`, `client/src/pages/students/DashboardStudents.tsx` |
| **Recruiter** | Dashboard Analytics | Active listings, total applicants, status pie chart | Pulls live counts; trend badges are hardcoded strings | `PARTIALLY IMPLEMENTED` | `client/src/pages/recruiter/Overview.tsx#L61`, `server/src/services/recruiter-dashboard.service.ts` |
| **Recruiter** | Job Posting & Management | Create, edit, and close internship listings | Full CRUD on `Job` model with active toggle | `IMPLEMENTED` | `server/src/services/recruiter-job.service.ts#L24` |
| **Recruiter** | My Listings UI View | View all posted listings | Displays postings, but artificially truncated with `.slice(0, 3)` | `BROKEN` | `client/src/pages/recruiter/MyListings.tsx#L53` |
| **Recruiter** | Applicant Pipeline Review | View candidate details, match score, resume | Renders applicants, but resume popup fails due to relative URL origin mismatch | `BROKEN` | `client/src/components/recruiter/ApplicantCard.tsx#L70`, `client/src/pages/recruiter/ApplicantsList.tsx` |
| **Recruiter** | Match Score Breakdown | "Skill, experience, and education breakdown" (p. 18, 24) | Experience & education match are generated via seeded bitwise pseudo-random jitter | `BROKEN` | `server/src/utils/match-score.utils.ts#L23` |
| **Recruiter** | Update Application Status | Advance candidates through stages | Updates status in DB, triggers notification to student | `IMPLEMENTED` | `server/src/services/recruiter-applicant.service.ts#L104` |
| **Mentor** | Course Creation & Management | Author courses with video/pdf modules | Full CRUD on `Course` model, module ordering, disk file uploads | `IMPLEMENTED` | `server/src/controllers/mentor-course.controller.ts#L20` |
| **Mentor** | Live Session Management | Schedule and conduct demo/class sessions | Full CRUD on `LiveSession` model with access codes | `IMPLEMENTED` | `server/src/controllers/live-session.controller.ts#L20` |
| **Mentor** | Mentor Dashboard Overview | Overview metrics ("42 students, 12 trainings") | 100% hardcoded static numbers; no backend analytics route | `BROKEN` | `client/src/pages/mentor/MentorHome.tsx#L25` |
| **Mentor** | Skill Trainings Module | Manage training workshops | 100% in-memory mock data (`MOCK_TRAININGS`); no DB persistence | `BROKEN` | `client/src/pages/mentor/MentorTrainings.tsx#L38` |
| **Mentor** | Assignments & Grading | Assign tasks to students and evaluate progress | 100% in-memory mock data (`MOCK_ASSIGNMENTS`); no model or API exists | `MISSING` | `client/src/pages/mentor/MentorAssignments.tsx#L20` |
| **Mentor** | Student Progress Tracking | Review student module progression | Fakes data by querying all public students and mapping `profileCompletion` to progress | `BROKEN` | `client/src/pages/mentor/MentorStudents.tsx#L31` |
| **Mentor** | Direct Messaging | Chat between mentors and students | 100% in-memory mock data (`MOCK_MESSAGES`); no socket or message model | `MISSING` | `client/src/pages/mentor/MentorMessage.tsx#L20` |
| **Scraping** | Internshala Aggregation | Scrape live internships to augment portal | Scrapes 12 pages synchronously per search request; no cache; risks 12s timeout | `BROKEN` | `server/src/services/internship-scraper.service.ts#L208` |
| **System** | Notifications | In-app alerts for status updates and applications | Functional for Students and Recruiters; completely absent for Mentors | `PARTIALLY IMPLEMENTED` | `server/src/routes/student.routes.ts#L66`, `client/src/components/NotificationBell.tsx#L32` |
| **System** | Automated Testing | Comprehensive functional verification | Zero backend tests; 1 placeholder test in frontend (`expect(true).toBe(true)`) | `MISSING` | `client/src/test/example.test.ts#L4` |

---

## 5. Technology Discrepancy Analysis & Migration Plan

The officially approved stack for this major project specifies the following technologies:

- **Frontend:** Next.js, React.js, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express.js, PostgreSQL, Redis
- **AI Services:** Python, FastAPI, LangChain, LLMs, Embeddings, Vector DB
- **Infrastructure:** REST APIs, Git/GitHub, Docker

The actual repository deviates from this spec in four significant ways. Each discrepancy is analyzed below with a migration decision, risk assessment, and assigned commit reference.

---

### Discrepancy 1: React + Vite vs. Next.js

| Field | Detail |
| --- | --- |
| **Current Implementation** | React 18 SPA with Vite bundler (`^5.4.19`); client-side routing via React Router v6; deployed to Vercel as a static bundle |
| **Approved Target** | Next.js (SSR / SSG with App Router or Pages Router) |
| **Decision** | **DEFER** — Next.js migration is not required to achieve approved project objectives. The existing React SPA satisfies all feature requirements (auth, dashboards, AI-powered flows). Migration would force a complete restructuring of routing, page components, data-fetching patterns, and the Vite build pipeline — introducing significant risk and rework for minimal functional benefit within the December 2026 deadline. |
| **Why Deferral Is Safe** | The major-project evaluation criteria focus on AI/ML integration, semantic matching, and full-stack delivery — not on the SSR framework choice. Vercel CDN edge distribution of the Vite bundle provides adequate performance for academic demonstration. |
| **Affected Modules** | Entire `client/` directory — all pages, layouts, routing, `vite.config.ts`, deployment config |
| **Risk** | Medium if forced mid-project; Low if deferred |
| **Commit** | **MIG-01** — Document this deferral decision in `docs/architecture/stack-decisions.md`. Add an ADR (Architecture Decision Record) explaining the React + Vite retention rationale. |

---

### Discrepancy 2: MongoDB vs. PostgreSQL

| Field | Detail |
| --- | --- |
| **Current Implementation** | MongoDB Atlas (MongoDB 7.x) with Mongoose v9 (`^9.3.2`); unified `User` document model with role-discriminated sparse fields; embedded arrays for skills, education, roadmap tasks |
| **Approved Target** | PostgreSQL with a relational schema |
| **Decision** | **DEFER** — MongoDB satisfactorily serves the current data model. The flexible document schema (role-discriminated `User`, embedded arrays for skills and roadmap data) would require a full relational redesign under PostgreSQL. Migration would entail: choosing and configuring an ORM (Prisma or TypeORM), designing normalized relational schemas, writing and executing data migrations, and re-wiring all Mongoose query patterns. This poses a high risk of data corruption and development delay within Dec 2026. |
| **Why Deferral Is Safe** | MongoDB Atlas is a managed, production-grade cloud database. The document model is well-suited for the portal's flexible user profiles and embedded skill arrays. PostgreSQL is the preferred eventual target for production, but not a blocker for major-project delivery. |
| **Affected Modules** | `server/src/models/`, `server/src/services/`, `server/src/config/db.ts`, all controller query patterns |
| **Migration Risks** | Schema redesign complexity; data type mismatches (ObjectID → UUID); ORM learning curve; full data migration script required |
| **Risk** | High within Dec 2026 deadline |
| **Commit** | **MIG-02** — Document deferral in architecture notes. Proceed with adding Redis integration (see Discrepancy 3). |

---

### Discrepancy 3: Redis — Not Present

| Field | Detail |
| --- | --- |
| **Current Implementation** | No caching layer; no background job queue. The scraper fires synchronous HTTP calls on every `/api/internships` request. Session/token data is stateless (JWTs only). |
| **Approved Target** | Redis for caching and job queues |
| **Decision** | **IMPLEMENT** — Redis is required for three critical functions: **(a)** a background scraping queue to decouple the synchronous `scrapeInternshala()` bottleneck from the HTTP request lifecycle, **(b)** TTL-based caching of scraped internship results to eliminate per-request 12-second Internshala calls, **(c)** optional session/token blacklisting for JWT invalidation on logout. |
| **Affected Modules** | `server/src/services/internship-scraper.service.ts`, `server/src/routes/internship.routes.ts`, new `server/src/workers/scraper.worker.ts`, new `server/src/config/redis.config.ts` |
| **Implementation Plan** | 1. Add `ioredis` and `bullmq` packages to `server/package.json`. 2. Create `redis.config.ts` connecting to Redis (local dev via Docker Compose; production via Redis Cloud or Render Redis). 3. Create `scraper.worker.ts` as a BullMQ worker that runs `scrapeInternshala()` on a scheduled job and writes results to a Redis key with a 30-minute TTL. 4. Modify `internship.routes.ts` to serve cached results first, triggering a background refresh if stale. |
| **Compatibility Risk** | Low — Redis is additive and does not touch existing MongoDB or Express logic. Graceful fallback to live scrape if Redis is unavailable. |
| **Commit** | **MIG-03** — Add `ioredis` + `bullmq` dependencies; implement Redis config, BullMQ scraper worker, and cache-first internship route. |

---

### Discrepancy 4: Python FastAPI AI Service — Not Present

| Field | Detail |
| --- | --- |
| **Current Implementation** | No AI services whatsoever. Resume parsing is `parseResumeStub()` returning `[]`. Skill matching uses three conflicting deterministic algorithms (see Section 7.2). No LLMs, no embeddings, no vector database. |
| **Approved Target** | Python FastAPI microservice with LangChain, LLMs (Gemini / OpenAI), vector embeddings, and a vector database (Pinecone / ChromaDB / Qdrant) |
| **Decision** | **IMPLEMENT** — This is the core deliverable of the major project and cannot be deferred. The AI service provides: NLP resume parsing, semantic skill-gap analysis, embedding-based candidate-to-job matching, AI-powered mock interview engine, and course recommendations via vector similarity. Without this service, the project fails to meet its primary academic objective. |
| **Affected Modules** | New top-level `api/` directory (Python FastAPI service); `server/src/services/student-profile.service.ts` (resume parsing integration); `server/src/services/match.service.ts` (replacement with AI match endpoint proxy); new student and recruiter AI-facing routes |
| **Implementation Plan** | Build the `api/` FastAPI service in phases per `01-foundation-and-integration.md`: resume text extraction → LLM parsing → skill embedding → vector DB upsert → semantic search endpoints → mock interview LLM chain → candidate ranking API. The Node.js Express server calls the FastAPI service over HTTP (internal service-to-service) or via Docker Compose networking. |
| **Compatibility Risk** | Medium — Requires Docker Compose for local multi-service orchestration; production deployment requires a separate Python service (Render, Railway, or Cloud Run). Token budget and LLM API rate limits must be managed. |
| **Data Migration Risk** | Low for new features (additive). Medium for replacing stub `parseResumeStub` — existing resume files are on ephemeral disk and will need re-parsing after cloud storage migration (FOUND-06). |
| **Commits** | **AI-01 through AI-10** — See `docs/todo/01-foundation-and-integration.md` for full per-commit breakdown. |

---

## 6. Carry-Forward & Phase Alignment

The following table tracks features that were partially implemented or entirely missing at the end of Phase 1 (minor project), their carry-forward action for Phase 2 (major project), the responsible commit IDs, and their priority.

| Feature | Phase 1 Status | Carry-Forward Action | Phase 2 Commit(s) | Priority |
| --- | --- | --- | --- | --- |
| Assessment persistence | Partially Implemented (frontend only — scores never persisted to DB) | Add backend `Assessment` model + submission endpoint; wire `submitEvaluation()` to POST `/api/student/assessments` | STU-13, STU-14 | **P0** |
| Course module progress tracking | Missing endpoint (model defines `completeModule()` but no route exposed) | Add module completion API (`POST /api/student/courses/:id/modules/:moduleId/complete`) + UI progress update | STU-16, STU-17 | **P0** |
| Mentor mock data replacement | BROKEN — 100% mock (`MOCK_TRAININGS`, `MOCK_ASSIGNMENTS`, `MOCK_MESSAGES`, `MOCK_STUDENTS`) | Replace all in-memory fixtures with DB-backed Mongoose schemas and Express routes for trainings, assignments, messaging, and student progress | MEN-01..MEN-08 | **P1** |
| Recruiter listing slice fix | BROKEN — `.slice(0, 3)` hardcoded cap on `MyListings.tsx#L53` | Remove `.slice(0, 3)` truncation; add server-side pagination (`page`, `limit` query params) to recruiter listings endpoint | REC-01 | **P0** |
| Resume cloud storage | BROKEN — files stored on ephemeral Render disk, wiped on restart; resume preview 404s due to origin mismatch | Integrate Cloudinary or AWS S3 for persistent resume/avatar/module-file storage; fix `ApplicantCard.tsx` URL construction | FOUND-06 | **P0** |
| Automated test suite | MISSING — zero backend tests; 1 placeholder frontend test | Set up Vitest (client unit tests) + Supertest (server integration tests); cover auth flows, match service, and application endpoints | FOUND-12..FOUND-14 | **P0** |
| Skill-gap analysis (AI) | MISSING — no semantic skill comparison exists | Build FastAPI `/analyze/skill-gap` endpoint using student embedding vs. job description embedding; integrate into student dashboard | AI-04 | **P0** |
| AI mock interview | MISSING — no interview engine of any kind | Build LLM-based interview question generator + response evaluator in FastAPI; expose via `/interview/start` and `/interview/evaluate`; wire to student UI | AI-08, STU-20 | **P0** |
| Semantic candidate matching | BROKEN — fake scores via bitwise pseudo-random jitter (`match-score.utils.ts#L23`) | Replace deterministic fake scores with embedding-based cosine similarity between resume vector and job description vector via FastAPI | AI-05, REC-11 | **P0** |
| Mentor performance dashboard | MISSING — static hardcoded numbers (`"42 students"`) | Build real progress analytics API aggregating enrollment completion rates, quiz scores, and session attendance per mentor's courses | MEN-07 | **P1** |

---

## 7. Architectural & Implementation Weaknesses

### 7.1 Fragile Ephemeral File Storage

- **Code Reference:** `server/src/config/upload.config.ts`, `server/src/app.ts#L68-L77`.
- **The Issue:** Resumes, user profile avatars, and course module videos/PDFs (up to 80MB) are uploaded directly to the local filesystem (`process.cwd() + "/uploads/"`).
- **The Impact:** On platforms like Render or Vercel, server containers run in ephemeral filesystems without persistent disk volumes. Every redeploy, crash restart, or scaling event wipes all uploaded candidate resumes and course materials.
- **Frontend Defect:** `client/src/components/recruiter/ApplicantCard.tsx#L70` executes `window.open(applicant.resumeUrl, "_blank")`. Because `applicant.resumeUrl` is a relative path (e.g., `/uploads/resumes/...`), the browser attempts to fetch it from the frontend origin (`http://localhost:8080`), resulting in a 404 Not Found since Express serves files on port 5000.

### 7.2 Fragmented & Mathematically Flawed Skill Matching

There are **three completely divergent matching implementations** across the repository:

1. **Backend Match Service (`server/src/services/match.service.ts#L23-L41`):**

   ```typescript
   const matchedRequired = requiredSkills.filter(skill => studentSkills.includes(skill));
   const score = requiredSkills.length > 0 ? (matchedRequired.length / requiredSkills.length) * 100 : 0;
   ```

   *Flaw:* Exact case-sensitive string matching (`"react"` does not match `"React"`). Has no minimum score floor.
2. **Backend Utility Matcher (`server/src/utils/match-score.utils.ts#L4-L17`):**

   ```typescript
   const set = new Set(studentSkills.map(norm));
   let overlap = 0;
   for (const j of jobSkills) { if (set.has(norm(j))) overlap += 1; }
   const base = Math.round((overlap / jobSkills.length) * 100);
   return Math.min(100, Math.max(40, base || 45));
   ```

   *Flaw:* Employs lowercase normalization, but artificially clamps scores to a minimum of 40. In fact, if `base === 0`, `base || 45` forces a score of 45% for candidates with zero matching skills. In addition, `stableMatchBreakdown` synthesizes fake "Experience Match" and "Education Match" scores using arbitrary bitwise string hashing.
3. **Frontend Recommended Internships (`client/src/pages/students/RecommendedInternships.tsx#L12-L26`):**

   ```typescript
   const matched = profileSkills.filter((skill) => internshipText.includes(normalize(skill)));
   return Math.min(100, Math.round((matched.length / profileSkills.length) * 100));
   ```

   *Flaw:* Divides by `profileSkills.length` instead of required skills. A student with 20 profile skills matching 2 job skills receives a 10% score, while a student with 1 profile skill matching 1 job skill receives 100%. Furthermore, `internshipText.includes` matches partial substrings (e.g., skill `"c"` matches `"company"`, `"react"`, and `"cloud"`).
4. **Dead Service:** `client/src/services/matchService.ts` wraps the backend `/api/match` and `/api/suggestions` routes, but is never imported or invoked by any component in the entire client application.

### 7.3 Synchronous Web Scraper Bottleneck

- **Code Reference:** `server/src/services/internship-scraper.service.ts#L208-L236`.
- **The Issue:** Whenever `/api/internships` is queried, `scrapeInternshala()` fires 12 parallel HTTP requests via Axios directly to `internshala.com` with a 12-second timeout per page.
- **The Impact:**
  - Every single search or page load incurs heavy external latency.
  - No database caching or Redis layer exists.
  - Rapid queries trigger rate-limiting or IP blocking from the external provider, causing the user to wait up to 12 seconds before receiving fallback mock data.

### 7.4 Missing Persistence in Critical Student & Mentor Flows

- **Skill Evaluation Quizzes (`client/src/pages/students/SkillEvaluation.tsx`):** The quiz interface features timed testing and scoring, but `submitEvaluation()` merely switches local state to `"result"`. The completed score, attempted questions, and timestamp are never submitted to the backend or recorded on the student profile.
- **Course Progress Tracking (`server/src/controllers/student-course.controller.ts`):** Although the `Enrollment` model defines `moduleProgress` and methods like `completeModule()`, the backend exposes no route allowing students to mark modules as complete, record view duration, or update course progress.
- **Mentor Role Deficiencies:** The Mentor dashboard contains five navigation views (`/trainings`, `/students`, `/assignments`, `/progress`, `/messages`) that are not backed by any Mongoose schema or API routes:
  - `MentorTrainings.tsx` uses `MOCK_TRAININGS`.
  - `MentorAssignments.tsx` uses `MOCK_ASSIGNMENTS`.
  - `MentorProgress.tsx` uses `MOCK_STUDENTS`.
  - `MentorMessage.tsx` uses `MOCK_MESSAGES`.
  - `MentorStudents.tsx` queries all public students and fakes course progress using `profileCompletion`.

### 7.5 Dead Code and Legacy Artifacts

- **Dead Frontend Services:**
  - `client/src/services/authService.ts`: 73 lines of unused mock login/register logic.
  - `client/src/services/matchService.ts`: 40 lines of uncalled wrappers for `/api/match` and `/api/suggestions`.
- **Duplicate Backend Models:**
  - `server/src/models/course.ts` merely re-exports `course.model.js`.
  - `server/src/models/notification.ts` merely re-exports `notification.model.js`.
- **Hardcoded Limitations:**
  - `client/src/pages/recruiter/MyListings.tsx#L53`: `jobs.slice(0, 3).map(...)` restricts recruiters to seeing only 3 listings, regardless of how many exist in the database.
  - `client/src/pages/recruiter/Overview.tsx#L61, L72`: Trend statistics `+15 this week` and `+3 scheduled` are hardcoded strings.

---

## 8. Security & Performance Vulnerabilities

### 8.1 Authentication & Token Leakage Risks

- **`localStorage` vs. `HttpOnly` Cookies:**
  - In `client/src/contexts/AuthContext.tsx#L96`, the JWT access token is written to `localStorage.setItem("accessToken", urlToken)`.
  - While refresh tokens use `HttpOnly` cookies, keeping access tokens in `localStorage` leaves sessions vulnerable to token theft via Cross-Site Scripting (XSS).
- **Unauthenticated Match Routes:**
  - In `server/src/routes/match.routes.ts`, `/api/match/:studentId/:internshipId` and `/api/suggestions/:studentId/:internshipId` do not employ `authenticate` or `authorize` middleware. Any unauthenticated caller can scrape match results and student skill tags by iterating over Mongo ObjectIDs.

### 8.2 Missing Parameter Validation & Unhandled Mongoose CastErrors

- In controllers such as `match.controller.ts#L20`, raw route parameters `studentId` and `internshipId` are passed directly into `User.findById(studentId)` without ObjectID validation.
- Supplying an invalid hexadecimal string throws a Mongoose `CastError`, which crashes into the generic 500 error block instead of returning a clean 400 Bad Request.

### 8.3 Missing Database Indexes

- The `User` model lacks multikey indexing on `studentSkills`, making `$all` and `$in` skill searches on public directory routes inefficient under load.
- The `Job` model lacks an index on `recruiterId` alone (only `{ company: 1, isActive: 1 }` is indexed), slowing down recruiter listing queries as the collection scales.
- No database transactions (`session.withTransaction`) are used for compound operations (e.g., job application submission + applicant counter updates).

---

## 9. Recommended Priorities for Major Project

| Priority | Module / Area | Focus & Actionable Objective |
| --- | --- | --- |
| **P0 (Critical)** | **Shared Infrastructure** | Replace ephemeral local disk storage with cloud object storage (Cloudinary/S3). Fix recruiter resume preview origin mismatch bug. |
| **P0 (Critical)** | **Auth & Security** | Secure unauthenticated match endpoints, enforce route parameter validation, and standardize token handling. |
| **P0 (Critical)** | **Automated Testing** | Set up Vitest and Supertest testing suites for unit and integration testing across client and server. |
| **P0 (Critical)** | **Redis Integration** | Implement BullMQ scraper worker and Redis caching layer (MIG-03) to fix synchronous scraper bottleneck. |
| **P0 (Critical)** | **Python FastAPI AI Service** | Build `api/` FastAPI microservice with LangChain, resume parsing, embeddings, and vector DB (AI-01..AI-10). |
| **P1 (High)** | **Skill Matching Engine** | Consolidate the 3 conflicting match algorithms into a single, standardized, case-insensitive overlap and vector scoring service. |
| **P1 (High)** | **Student Assessments** | Implement database persistence for skill quizzes and assessments; record scores and verified skills on student profile. |
| **P1 (High)** | **Course Progress** | Implement module completion and progress tracking endpoints in the student and mentor course workflows. |
| **P2 (Medium)** | **Mentor Module Overhaul** | Replace mock data in Mentor assignments, trainings, and student progress with persistent Mongoose schemas. |
| **P2 (Medium)** | **Recruiter Fixes** | Remove `.slice(0, 3)` hardcoded limit on listings; compute live trends for recruiter dashboard. |
| **P2 (Medium)** | **Real AI / NLP Parsing** | Integrate a real resume extraction pipeline (PDF/DOCX text parsing + entity recognition) to replace `parseResumeStub`. |
| **P3 (Low)** | **Code Cleanup** | Remove dead mock files (`authService.ts`, redundant re-export models, uncalled wrappers). |
