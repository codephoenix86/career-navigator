# Shared Foundation & System Integration Roadmap

## 1. Overview & Architectural Rationale

This specification details the foundational, cross-cutting engineering tasks required for the major-project phase of **Career Navigator**.

Prior to building or refining role-specific capabilities for Students, Recruiters, and Mentors, the platform requires a robust, secure, and verifiable shared foundation. Establishing this foundation upfront prevents code duplication, eliminates data loss on ephemeral cloud deployments, ensures strict type safety across client and server, and provides automated testing for ongoing development.

---

## 2. Phase 1: Shared Typing, Contracts & Monorepo Hygiene

### 2.1 Phase Overview

- **Objective:** Establish unified type contracts and remove dead code, legacy mock files, and redundant re-exports.
- **Current Problem:** Client and server maintain separate, often drifting interface definitions for shared entities (`User`, `Job`, `Application`, `Course`, `Enrollment`, `Notification`). Furthermore, legacy mock services (`authService.ts`, uncalled `matchService.ts`) and duplicate model files create confusion.
- **Proposed Solution:** Consolidate domain types into shared contract modules, delete dead mock services, and ensure single source-of-truth schemas.
- **Dependencies:** None.
- **Expected Outcome:** Clean codebase, shared domain definitions, zero unused mock files.

---

### Commit FOUND-01: Shared Domain Type Contracts & DTO Standard

- **Commit ID:** `FOUND-01`
- **Suggested Commit Message:** `refactor(types): standardize shared domain interfaces and api response envelopes`
- **Responsibilities:**
  - Standardize API response envelopes across backend and frontend.
  - Align domain models (`User`, `Job`, `Application`, `Course`, `Enrollment`, `Notification`) between `server/src/types/` and `client/src/types/`.
- **Files/Modules Likely to be Affected:**
  - `server/src/types/api.types.ts` (new)
  - `server/src/utils/response.utils.ts`
  - `client/src/types/api.types.ts` (new)
  - `client/src/lib/axios.ts`
- **Implementation Details:**
  - Create a generic `ApiResponse<T>` envelope containing `{ success: boolean; message: string; data?: T; errors?: Record<string, string[]> }`.
  - Refactor `response.utils.ts` on the server to strictly enforce the envelope shape.
  - Define shared pagination contracts `{ page: number; limit: number; total: number; totalPages: number }`.
- **Dependencies:** None.
- **Expected Outcomes:** Uniform JSON structure across all API endpoints; typed client response parsing.
- **Acceptance Criteria:**
  - Every API endpoint returns identical `{ success, message, data }` or `{ success, message, errors }` structures.
  - Client Axios instance types response data with the generic envelope.
- **Testing Requirements:**
  - Unit test verifying `sendSuccess` and `sendError` utilities generate compliant response payloads.

---

### Commit FOUND-02: Codebase Hygiene & Deprecation of Dead Artifacts

- **Commit ID:** `FOUND-02`
- **Suggested Commit Message:** `chore(cleanup): remove legacy mocks and consolidate model re-exports`
- **Responsibilities:**
  - Remove dead client mock files (`client/src/services/authService.ts`).
  - Deprecate uncalled frontend match service (`client/src/services/matchService.ts`) in favor of centralized portal services.
  - Consolidate redundant backend model re-exports (`server/src/models/course.ts` and `server/src/models/notification.ts`).
- **Files/Modules Likely to be Affected:**
  - `client/src/services/authService.ts` (remove)
  - `client/src/services/matchService.ts` (remove or consolidate)
  - `server/src/models/course.ts` (remove; update imports to `course.model.js`)
  - `server/src/models/notification.ts` (remove; update imports to `notification.model.js`)
- **Implementation Details:**
  - Verify that no application imports reference `authService.ts` before deletion.
  - Update any residual imports targeting `course.ts` or `notification.ts` to reference `course.model.js` and `notification.model.js`.
  - Run TypeScript compiler across client and server to verify clean compilation.
- **Dependencies:** `FOUND-01`.
- **Expected Outcomes:** Reduction in technical debt; zero confusion between live services and unused mocks.
- **Acceptance Criteria:**
  - `tsc --noEmit` runs with 0 errors across both `client/` and `server/`.
- **Testing Requirements:**
  - Full project build passes (`npm run build` in client and `npm run typecheck` in server).

---

## 3. Phase 2: Security Hardening, Authentication & Validation

### 3.1 Phase Overview

- **Objective:** Secure unauthenticated match endpoints, harmonize token handling between client and server, and enforce parameter validation.
- **Current Problem:** Match routes (`/api/match/...` and `/api/suggestions/...`) are unauthenticated. Access tokens stored in `localStorage` pose XSS exposure risks. Malformed Mongo ObjectIDs cause unhandled 500 CastErrors.
- **Proposed Solution:** Attach authentication and role authorization to match endpoints, validate all URL parameters via Zod, and harden token management.
- **Dependencies:** Phase 1.
- **Expected Outcome:** Zero unauthenticated leaks of user data; clean 400 Bad Request responses on invalid parameters; hardened session management.

---

### Commit FOUND-03: Route Guard Hardening for Match & Suggestion APIs

- **Commit ID:** `FOUND-03`
- **Suggested Commit Message:** `feat(security): enforce authentication and ownership on match and suggestion routes`
- **Responsibilities:**
  - Guard `/api/match/:studentId/:internshipId` and `/api/suggestions/:studentId/:internshipId` with `authenticate`.
  - Verify that the calling user matches the requested `studentId` or holds the `recruiter` role.
- **Files/Modules Likely to be Affected:**
  - `server/src/routes/match.routes.ts`
  - `server/src/controllers/match.controller.ts`
- **Implementation Details:**
  - Attach `authenticate` middleware to `match.routes.ts`.
  - In `match.controller.ts`, check authorization: `if (req.user.role === 'student' && req.user.userId !== studentId) throw new AppError(403, "Forbidden")`.
  - Ensure recruiter callers are permitted to inspect match calculations for applicants to their listings.
- **Dependencies:** `FOUND-01`.
- **Expected Outcomes:** Unauthenticated callers can no longer scrape candidate match details or skills.
- **Acceptance Criteria:**
  - Calling `/api/match/...` without an `Authorization` header or cookie returns `401 Unauthorized`.
  - Calling with a student token matching another student's ID returns `403 Forbidden`.
- **Testing Requirements:**
  - Integration tests for unauthenticated, unauthorized, and authorized requests to match endpoints.

---

### Commit FOUND-04: MongoDB Parameter Validation Middleware & AppError Standardization

- **Commit ID:** `FOUND-04`
- **Suggested Commit Message:** `feat(validation): add objectid validation middleware and centralized error handler`
- **Responsibilities:**
  - Prevent Mongoose `CastError` exceptions caused by malformed route parameters.
  - Implement reusable Zod validation middleware for path parameters.
  - Enhance centralized error middleware to format errors into standard envelopes.
- **Files/Modules Likely to be Affected:**
  - `server/src/middleware/validate.middleware.ts`
  - `server/src/middleware/error.middleware.ts` (new)
  - `server/src/app.ts`
  - All router files taking `:id`, `:studentId`, `:courseId`, `:jobId`
- **Implementation Details:**
  - Create a Zod ObjectId validator: `z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format")`.
  - Create `validateParams(schema)` middleware and apply to parameter routes.
  - In error middleware, catch `CastError` and return `400 Bad Request` with `{ success: false, message: "Resource not found or invalid ID" }`.
- **Dependencies:** `FOUND-03`.
- **Expected Outcomes:** Eliminates all 500 Internal Server Errors caused by invalid URL IDs.
- **Acceptance Criteria:**
  - Sending `GET /api/student/jobs/invalid-id-123` returns `400 Bad Request`, not `500 Internal Server Error`.
- **Testing Requirements:**
  - Integration test asserting 400 response for non-hex IDs on student, recruiter, and mentor routes.

---

### Commit FOUND-05: Client-Side Token Storage & Auto-Refresh Harmonization

- **Commit ID:** `FOUND-05`
- **Suggested Commit Message:** `fix(auth): harmonize jwt token refresh and secure transport handling`
- **Responsibilities:**
  - Clean up token storage in `AuthContext.tsx`.
  - Ensure Axios response interceptor properly serializes queued requests during token refresh.
  - Add graceful session expiration handling with user notifications.
- **Files/Modules Likely to be Affected:**
  - `client/src/contexts/AuthContext.tsx`
  - `client/src/lib/axios.ts`
  - `client/src/components/auth/ProtectedRoute.tsx`
- **Implementation Details:**
  - Refactor `axios.ts` failed request queue logic to ensure concurrent requests received during a 401 refresh are retried seamlessly once the new access token is issued.
  - Add session expiration event toast alerting the user when refresh tokens expire.
- **Dependencies:** `FOUND-01`.
- **Expected Outcomes:** Smooth user experience during token refresh without sudden session drops or race conditions.
- **Acceptance Criteria:**
  - Multiple simultaneous API requests during token expiration successfully resolve after a single refresh call.
- **Testing Requirements:**
  - Unit test for `axios.ts` interceptor verifying failed queue processing on 401.

---

## 4. Phase 3: Cloud Object Storage & Media Management

### 4.1 Phase Overview

- **Objective:** Eliminate ephemeral local disk storage by migrating file uploads to a persistent cloud object storage service (Cloudinary or AWS S3).
- **Current Problem:** Resumes, user avatars, and course videos are written to `./uploads/` on the server's local disk. On Render and Vercel, container instances are ephemeral; all uploaded files vanish upon redeployment or restart. Furthermore, recruiter resume links open relative URLs on the wrong port (`localhost:8080`), producing 404 errors.
- **Proposed Solution:** Build a unified storage service abstraction supporting Cloudinary / S3 with signed URLs, and update frontend components to handle absolute URLs.
- **Dependencies:** Phase 2.
- **Expected Outcome:** Zero file loss on container restarts; reliable, fast CDN delivery for resumes, avatars, and videos.

---

### Commit FOUND-06: Cloud Object Storage Service Abstraction

- **Commit ID:** `FOUND-06`
- **Suggested Commit Message:** `feat(storage): implement cloud storage service for resumes, avatars, and course media`
- **Responsibilities:**
  - Implement a `StorageService` interface with Cloudinary (or S3) adapter.
  - Replace Multer disk storage in `upload.config.ts` with memory storage passing buffers to the cloud storage provider.
  - Store permanent, HTTPS CDN URLs in MongoDB (`User.avatar`, `User.resumeUrl`, `Course.thumbnailUrl`, `Module.contentUrl`).
- **Files/Modules Likely to be Affected:**
  - `server/src/services/storage.service.ts` (new)
  - `server/src/config/upload.config.ts`
  - `server/src/config/env.ts`
  - `server/src/controllers/student-portal.controller.ts`
  - `server/src/controllers/mentor-course.controller.ts`
  - `server/src/controllers/auth.controller.ts`
- **Implementation Details:**
  - Integrate `cloudinary` SDK (already referenced in `env.ts`).
  - Configure folders: `career-navigator/resumes`, `career-navigator/avatars`, `career-navigator/courses`.
  - For resumes, enforce PDF/DOCX MIME types; for avatars, enforce image formats; for course videos, support video uploads up to 80MB.
  - Return `{ url: string, publicId: string }` from upload service.
- **Dependencies:** `FOUND-04`.
- **Expected Outcomes:** Uploaded files persist across deployments and are served via high-performance CDN URLs.
- **Acceptance Criteria:**
  - Uploading a resume returns a complete, publicly accessible HTTPS URL.
  - Server restarts do not affect the accessibility of uploaded files.
- **Testing Requirements:**
  - Unit tests with mocked storage client verifying upload and delete flows.

---

### Commit FOUND-07: Fix Recruiter Resume Preview Origin Mismatch

- **Commit ID:** `FOUND-07`
- **Suggested Commit Message:** `fix(recruiter): resolve resume url origin mismatch and add secure viewer link`
- **Responsibilities:**
  - Fix the broken resume preview link in `ApplicantCard.tsx`.
  - Support both legacy local paths and cloud CDN URLs gracefully.
- **Files/Modules Likely to be Affected:**
  - `client/src/components/recruiter/ApplicantCard.tsx`
  - `client/src/utils/url.utils.ts` (new)
- **Implementation Details:**
  - Create a utility function `resolveFileUrl(url: string | null): string`:
    - If `url` starts with `http://` or `https://`, return as is.
    - If `url` starts with `/uploads/`, prefix with `VITE_API_URL`.
  - Update `ApplicantCard.tsx#onViewResume`:

    ```typescript
    const fullUrl = resolveFileUrl(applicant.resumeUrl);
    window.open(fullUrl, "_blank", "noopener,noreferrer");
    ```

- **Dependencies:** `FOUND-06`.
- **Expected Outcomes:** Recruiters can view applicant resumes with a single click regardless of environment.
- **Acceptance Criteria:**
  - Clicking "View Resume" in recruiter applicants list successfully opens the resume PDF in a new tab without 404 errors.
- **Testing Requirements:**
  - Component test for `ApplicantCard` verifying `window.open` is called with the resolved URL.

---

## 5. Phase 4: Database Indexing, Consistency & Transactions

### 5.1 Phase Overview

- **Objective:** Optimize MongoDB query performance with compound indexes and guarantee data consistency via Mongoose transactions.
- **Current Problem:** Missing indexes on `studentSkills` and `Job.recruiterId` cause full collection scans as data grows. Multi-document operations (e.g., student applying to job + incrementing applicant count) are non-atomic and susceptible to race conditions.
- **Proposed Solution:** Define compound indexes for high-frequency queries and create a transactional execution wrapper for write operations.
- **Dependencies:** Phase 2.
- **Expected Outcome:** Sub-50ms query response times; zero orphaned records or desynchronized counters.

---

### Commit FOUND-08: Database Index Optimization for Search & Directories

- **Commit ID:** `FOUND-08`
- **Suggested Commit Message:** `perf(db): add compound and multikey indexes for jobs, users, and applications`
- **Responsibilities:**
  - Add missing indexes to `user.model.ts`, `job.model.ts`, `application.model.ts`, and `course.model.ts`.
- **Files/Modules Likely to be Affected:**
  - `server/src/models/user.model.ts`
  - `server/src/models/job.model.ts`
  - `server/src/models/course.model.ts`
  - `server/src/models/enrollment.model.ts`
- **Implementation Details:**
  - In `user.model.ts`:
    - Add multikey index: `{ studentSkills: 1, role: 1 }`
    - Add compound directory index: `{ role: 1, college: 1, branch: 1, location: 1 }`
  - In `job.model.ts`:
    - Add recruiter job index: `{ recruiterId: 1, isActive: 1, createdAt: -1 }`
  - In `course.model.ts`:
    - Add catalog search index: `{ isPublished: 1, category: 1, level: 1 }`
    - Add skill tag index: `{ skills: 1, isPublished: 1 }`
- **Dependencies:** `FOUND-01`.
- **Expected Outcomes:** Instantaneous query execution for public student directory and recruiter listings.
- **Acceptance Criteria:**
  - `explain("executionStats")` on directory and job queries shows `IXSCAN` rather than `COLLSCAN`.
- **Testing Requirements:**
  - DB schema verification test checking index registration on startup.

---

### Commit FOUND-09: Transaction Helper & Data Integrity Guardians

- **Commit ID:** `FOUND-09`
- **Suggested Commit Message:** `feat(db): add transaction runner utility for atomic multi-document operations`
- **Responsibilities:**
  - Implement a `withTransaction` utility wrapping Mongoose replica-set sessions.
  - Apply transactions to critical multi-write flows (application submission, course enrollment).
- **Files/Modules Likely to be Affected:**
  - `server/src/utils/transaction.utils.ts` (new)
  - `server/src/services/student-application.service.ts`
  - `server/src/services/student-course.service.ts`
- **Implementation Details:**
  - Create `withTransaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T>`.
  - Automatically handle commit, abort on error, and session cleanup.
  - In `applyToJob`:
    - Check duplicate application.
    - Create `Application` document with session.
    - Create in-app notification for recruiter with session.
- **Dependencies:** `FOUND-08`.
- **Expected Outcomes:** Complete atomicity; no orphaned applications or ghost notifications on write failures.
- **Acceptance Criteria:**
  - If notification creation fails during application submission, the application record is aborted and rolled back.
- **Testing Requirements:**
  - Integration test simulating write failure to verify transactional rollback.

---

## 6. Phase 5: Unified Cross-Role Notification & Event Infrastructure

### 6.1 Phase Overview

- **Objective:** Extend backend notification routing and controller support to the Mentor role, and enhance the client notification bell.
- **Current Problem:** Only Students and Recruiters have notification routes. Mentors have zero backend notification support (`NotificationBell.tsx#L32` notes: `// No mentor notifications endpoint in backend API docs`). Furthermore, the notification drawer lacks pagination and read status toggling.
- **Proposed Solution:** Mount `/api/mentor/notifications`, create mentor notification handlers, and upgrade `NotificationBell` with full interactivity.
- **Dependencies:** Phase 2.
- **Expected Outcome:** Full multi-role notification support; interactive in-app bell drawer for all users.

---

### Commit FOUND-10: Backend Notification Support for Mentor Role

- **Commit ID:** `FOUND-10`
- **Suggested Commit Message:** `feat(notifications): add mentor notification endpoints and event triggers`
- **Responsibilities:**
  - Add notification routes under `/api/mentor/notifications`.
  - Trigger mentor notifications when students enroll in a course or attend live sessions.
- **Files/Modules Likely to be Affected:**
  - `server/src/routes/mentor.routes.ts`
  - `server/src/controllers/mentor-course.controller.ts`
  - `server/src/controllers/notification.controller.ts` (new or extended)
  - `server/src/services/notification.service.ts`
- **Implementation Details:**
  - Mount `GET /api/mentor/notifications`, `PATCH /api/mentor/notifications/:id/read`, `POST /api/mentor/notifications/read-all`.
  - In `student-course.service.ts`, when a student enrolls in a course, create a `course_enrolled` notification for the mentor.
- **Dependencies:** `FOUND-04`.
- **Expected Outcomes:** Mentors receive timely alerts when students enroll in their published content.
- **Acceptance Criteria:**
  - Enrolling in a course generates a notification for the course author with type `course_enrolled`.
  - Mentor calling `GET /api/mentor/notifications` receives their notifications list.
- **Testing Requirements:**
  - Integration test for mentor notification retrieval and mark-read flow.

---

### Commit FOUND-11: Interactive Multi-Role Notification Drawer

- **Commit ID:** `FOUND-11`
- **Suggested Commit Message:** `feat(ui): upgrade notification bell with multi-role routing and mark-as-read actions`
- **Responsibilities:**
  - Update `NotificationBell.tsx` to support Mentor notifications.
  - Implement "Mark as read" on click and "Mark all read" button.
  - Add deep navigation linking to corresponding resources (application, course, session).
- **Files/Modules Likely to be Affected:**
  - `client/src/components/NotificationBell.tsx`
  - `client/src/services/notifications.service.ts`
- **Implementation Details:**
  - Add `listMentor(options)` to `notifications.service.ts`.
  - Render an interactive header with unread badge count and a "Mark all read" action button.
  - Clicking a notification marks it as read immediately in UI and dispatches PATCH request.
- **Dependencies:** `FOUND-10`.
- **Expected Outcomes:** Seamless, interactive notification experience for all three user roles.
- **Acceptance Criteria:**
  - Mentors see an active badge count when new enrollments occur.
  - Clicking "Mark all read" clears unread badges across the dashboard.
- **Testing Requirements:**
  - Component test for `NotificationBell` verifying rendering, interaction, and API dispatch.

---

## 7. Phase 6: Automated Testing & Continuous Integration (CI)

### 7.1 Phase Overview

- **Objective:** Establish automated testing infrastructure for client and server, and enforce continuous integration on GitHub.
- **Current Problem:** The backend has zero tests and no test runner configured. The frontend has one dummy test (`expect(true).toBe(true)`). There is no automated build or test pipeline validating code quality before pull requests are merged.
- **Proposed Solution:** Install and configure Vitest and Supertest on the server, configure Vitest + React Testing Library on the client, and create a GitHub Actions CI workflow.
- **Dependencies:** Phases 1–5.
- **Expected Outcome:** Reproducible local and remote test execution; pull requests automatically verified for linting, typing, and tests.

---

### Commit FOUND-12: Backend Integration Testing Suite Setup

- **Commit ID:** `FOUND-12`
- **Suggested Commit Message:** `test(server): configure vitest and supertest with mongodb memory server`
- **Responsibilities:**
  - Add testing dependencies to `server/package.json` (`vitest`, `supertest`, `mongodb-memory-server`).
  - Create test setup file with in-memory database lifecycle hooks.
  - Write initial test suites for authentication and health check.
- **Files/Modules Likely to be Affected:**
  - `server/package.json`
  - `server/vitest.config.ts` (new)
  - `server/src/test/setup.ts` (new)
  - `server/src/test/health.test.ts` (new)
  - `server/src/test/auth.test.ts` (new)
- **Implementation Details:**
  - Configure `vitest.config.ts` for Node.js environment.
  - In `setup.ts`, spin up `MongoMemoryServer` before tests and tear down after all suites complete.
  - Write test asserting `GET /health` returns `{ success: true, message: ... }`.
  - Write test asserting user registration and duplicate email rejection (`409 Conflict`).
- **Dependencies:** `FOUND-04`.
- **Expected Outcomes:** Fast, reliable in-memory integration testing without requiring a live MongoDB Atlas cluster.
- **Acceptance Criteria:**
  - Running `npm run test` in `server/` executes test suites and passes 100%.
- **Testing Requirements:**
  - Integration tests for `/health`, `/api/auth/register`, and `/api/auth/login`.

---

### Commit FOUND-13: Frontend Component & Service Testing Suite

- **Commit ID:** `FOUND-13`
- **Suggested Commit Message:** `test(client): configure vitest and react testing library for components and auth context`
- **Responsibilities:**
  - Configure Vitest with jsdom in `client/vitest.config.ts`.
  - Replace `example.test.ts` with meaningful tests for `AuthContext` and core UI components (`StatsCard`, `MatchScoreBadge`).
- **Files/Modules Likely to be Affected:**
  - `client/src/test/example.test.ts` (remove or replace)
  - `client/src/test/setup.ts`
  - `client/src/test/auth-context.test.tsx` (new)
  - `client/src/test/stats-card.test.tsx` (new)
- **Implementation Details:**
  - Configure `@testing-library/react` and `@testing-library/jest-dom`.
  - Mock Axios calls in tests using Vitest `vi.mock`.
  - Test `StatsCard` renders title, formatted value, and icon correctly.
  - Test `AuthContext` populates authenticated state upon successful mock login.
- **Dependencies:** `FOUND-01`.
- **Expected Outcomes:** Automated test suite validating client rendering and state management.
- **Acceptance Criteria:**
  - Running `npm run test` in `client/` passes with 0 failures.
- **Testing Requirements:**
  - Component tests for `StatsCard` and hook test for `useAuth`.

---

### Commit FOUND-14: GitHub Actions CI/CD Pipeline

- **Commit ID:** `FOUND-14`
- **Suggested Commit Message:** `ci: add github actions workflow for typecheck, lint, and automated testing`
- **Responsibilities:**
  - Create a GitHub Actions workflow `.github/workflows/ci.yml`.
  - Automate linting, typechecking, and test execution for both client and server on push and pull requests.
- **Files/Modules Likely to be Affected:**
  - `.github/workflows/ci.yml` (new)
- **Implementation Details:**
  - Job 1: `client-ci` (setup Node.js 20, install dependencies, run `npm run lint`, `npm run build`, `npm run test`).
  - Job 2: `server-ci` (setup Node.js 20, install dependencies, run `npm run typecheck`, `npm run test`).
- **Dependencies:** `FOUND-12`, `FOUND-13`.
- **Expected Outcomes:** Prevents regressions and broken builds from entering the repository.
- **Acceptance Criteria:**
  - GitHub Actions runs automatically on pushes to `main` and feature branches.
- **Testing Requirements:**
  - Verify CI workflow runs successfully on sample push.

---

## 8. Summary of Foundation Commits

| Commit ID | Title | Domain | Risk | Files Affected |
| --- | --- | --- | --- | --- |
| `FOUND-01` | Standardize shared DTOs & response envelopes | Types | Low | `server/src/types/`, `client/src/types/` |
| `FOUND-02` | Clean up legacy mocks and model re-exports | Hygiene | Low | `client/src/services/`, `server/src/models/` |
| `FOUND-03` | Enforce auth & authorization on match routes | Security | Medium | `server/src/routes/match.routes.ts` |
| `FOUND-04` | ObjectId validation middleware & AppError handler | Reliability | Low | `server/src/middleware/`, `server/src/app.ts` |
| `FOUND-05` | Harmonize client token refresh & request queue | Auth | Medium | `client/src/lib/axios.ts`, `AuthContext.tsx` |
| `FOUND-06` | Cloud object storage service (Cloudinary/S3) | Storage | High | `server/src/services/storage.service.ts` |
| `FOUND-07` | Fix recruiter resume preview origin mismatch | Bug Fix | Low | `client/src/components/recruiter/ApplicantCard.tsx` |
| `FOUND-08` | Optimize MongoDB compound & multikey indexes | Performance | Medium | `server/src/models/` |
| `FOUND-09` | Transaction runner utility for atomic operations | Integrity | Medium | `server/src/utils/transaction.utils.ts` |
| `FOUND-10` | Backend notification support for Mentor role | Mentor | Low | `server/src/routes/mentor.routes.ts` |
| `FOUND-11` | Interactive multi-role notification drawer | UI | Low | `client/src/components/NotificationBell.tsx` |
| `FOUND-12` | Backend integration testing suite setup | Testing | Medium | `server/vitest.config.ts`, `server/src/test/` |
| `FOUND-13` | Frontend component & service testing suite | Testing | Low | `client/src/test/` |
| `FOUND-14` | GitHub Actions CI workflow pipeline | DevOps | Low | `.github/workflows/ci.yml` |

---

## 9. Python AI Microservice Architecture (Phase 2: Oct–Dec 2026)

### 9.1 Overview & Rationale

The officially approved stack requires a Python FastAPI microservice integrating LangChain, Large Language Models, embeddings, and a vector database. This service handles all AI/ML workloads that are impractical to implement in Node.js:

- LLM-based text understanding (resume parsing, interview simulation)
- Embedding generation and semantic similarity search
- LangChain orchestration pipelines
- Market skill analysis from scraped job data

The Node.js Express backend communicates with this service via HTTP REST calls. The service runs as a separate container (`api/`).

**Integration pattern:** Node.js → HTTP POST → Python FastAPI → Response → Node.js returns to client

### 9.2 Service Structure

```
api/
├── main.py                    # FastAPI app entrypoint
├── requirements.txt           # Python dependencies
├── Dockerfile                 # Container definition
├── routers/
│   ├── skills.py             # Skill extraction & normalization endpoints
│   ├── analysis.py           # Skill-gap & market analysis endpoints
│   ├── matching.py           # Semantic candidate-job matching endpoints
│   ├── interview.py          # Mock interview generation & evaluation endpoints
│   └── recommendations.py    # Learning path & course recommendation endpoints
├── services/
│   ├── resume_parser.py      # PDF/DOCX text extraction (pdfplumber, python-docx)
│   ├── skill_extractor.py    # NER + taxonomy matching for skill extraction
│   ├── embeddings.py         # Embedding generation (sentence-transformers / OpenAI)
│   ├── vector_store.py       # Vector DB client (ChromaDB or Pinecone)
│   ├── llm_client.py         # LangChain LLM setup (Gemini / OpenAI)
│   ├── market_analyzer.py    # Industry skill demand from job corpus
│   ├── gap_analyzer.py       # Student gap identification
│   ├── interview_engine.py   # Mock interview session management
│   └── evaluator.py          # Interview response scoring
└── models/
    ├── schemas.py             # Pydantic request/response models
    └── constants.py           # Skill taxonomy, canonical mappings
```

### 9.3 AI Pipeline Specifications

For each of the 10 AI pipeline steps, full detail is provided below:

**Step 1: Resume Text Extraction**
- Input: PDF or DOCX file buffer (base64 from Node.js)
- Processing: pdfplumber (PDF), python-docx (DOCX)
- Output: `{ raw_text: str, sections: { contact, education, experience, skills, projects } }`
- Approach: Deterministic (regex + section header detection)
- API endpoint: `POST /ai/parse-resume`
- Vector storage: None
- Evaluation metric: Section detection accuracy on test resume corpus
- Failure handling: Return partial extraction with `confidence_score`; Node.js fallback to empty arrays

**Step 2: Skill Extraction & Normalization**
- Input: Raw text string or profile skills array
- Processing: spaCy NER + taxonomy dictionary of 500+ canonical skills with aliases
- Output: `{ skills: [{ canonical: "React", aliases: ["React.js", "ReactJS"], confidence: 0.95 }] }`
- Approach: Deterministic taxonomy matching + NER
- API endpoint: `POST /ai/extract-skills`
- Vector storage: Skill taxonomy embeddings in ChromaDB for fuzzy matching
- Evaluation: Precision/recall on labeled resume dataset
- Failure handling: Return raw token matches if NER fails

**Step 3: Industry Skill Demand Analysis**
- Input: Array of job descriptions from scraped corpus (stored in MongoDB)
- Processing: Aggregate skill frequency across recent job postings; compute demand score
- Output: `{ top_skills: [{ skill, demand_score, trend }], by_domain: {...} }`
- Approach: Deterministic frequency analysis + temporal trend calculation
- API endpoint: `GET /ai/market-skills?domain=&limit=`
- Vector storage: None (MongoDB aggregation)
- Evaluation: Demand score correlation with industry reports
- Failure handling: Return cached results from last successful analysis

**Step 4: Skill-Gap Identification**
- Input: `{ student_skills: [], target_job_skills: [], market_top_skills: [] }`
- Processing: Set difference analysis + gap severity scoring based on market demand
- Output: `{ missing_skills: [{ skill, severity: "critical|important|optional", market_demand_score }], gap_score: 0-100 }`
- Approach: Deterministic (set operations + market demand weighting)
- API endpoint: `POST /ai/skill-gap`
- Vector storage: None
- Evaluation: Gap score validation against mentor assessments
- Failure handling: Return pure set-difference gap without severity scoring

**Step 5: Semantic Skill & Job Matching**
- Input: `{ student_profile: {...}, job_description: str, required_skills: [] }`
- Processing: Generate embeddings for student skill summary and job description; compute cosine similarity; combine with exact skill overlap score (70% embedding, 30% exact)
- Output: `{ overall_score, semantic_score, exact_score, matched_skills, missing_skills, explanation }`
- Approach: AI (sentence-transformers embeddings + cosine similarity)
- API endpoint: `POST /ai/match-candidate`
- Vector storage: Pre-computed job description embeddings in ChromaDB
- Evaluation: Correlation between AI match scores and recruiter acceptance rates
- Failure handling: Fall back to exact skill overlap (STU-09 algorithm) if embedding service unavailable

**Step 6: Personalized Learning Recommendations**
- Input: `{ missing_skills: [], enrolled_courses: [], student_level: str, available_courses: [] }`
- Processing: Score each available course by: (a) skills covered that match missing skills, (b) difficulty alignment, (c) enrolled count (popularity)
- Output: `{ recommended_courses: [{ courseId, relevance_score, covers_skills: [], rationale }] }`
- Approach: Deterministic scoring (no LLM needed)
- API endpoint: `POST /ai/recommend-courses`
- Vector storage: Course description embeddings for semantic similarity
- Evaluation: Student enrollment rate on recommended vs non-recommended courses
- Failure handling: Return skill-tag intersection fallback

**Step 7: AI-Generated Assessments**
- Input: `{ skill: str, difficulty: "beginner|intermediate|advanced", question_count: int }`
- Processing: LangChain pipeline → LLM generates MCQ questions with distractors → structured output via Pydantic → mentor review flag
- Output: `{ questions: [{ question, options: [A,B,C,D], correct_answer, explanation }] }`
- Approach: LLM (Gemini/GPT-4 via LangChain) with structured output parsing
- API endpoint: `POST /ai/generate-assessment`
- Vector storage: Question bank embeddings to prevent duplicate questions
- Evaluation: Mentor approval rate and question quality score
- Failure handling: Return pre-seeded static question bank for the skill

**Step 8: Mock Interview Generation**
- Input: `{ job_description: str, required_skills: [], student_profile: {...}, round: int }`
- Processing: LangChain ConversationChain → generates contextual interview questions → maintains conversation history → progressive difficulty
- Output: `{ question: str, context: str, expected_topics: [], session_id: str }`
- Approach: LLM with conversation memory (LangChain ConversationBufferMemory)
- API endpoint: `POST /ai/interview/start`, `POST /ai/interview/respond`
- Vector storage: Interview session history (temporary, in Redis or ChromaDB)
- Evaluation: Student satisfaction rating, question relevance score
- Failure handling: Serve pre-defined question bank per skill domain

**Step 9: Interview Response Evaluation**
- Input: `{ question: str, student_response: str, expected_topics: [], job_context: str }`
- Processing: LLM evaluates response against expected topics; structured rubric scoring
- Output: `{ score: 0-10, feedback: str, strong_points: [], improvement_areas: [], suggested_answer_outline: str }`
- Approach: LLM with structured output (LangChain + Pydantic)
- API endpoint: `POST /ai/interview/evaluate`
- Vector storage: None
- Evaluation: Correlation between AI scores and expert human evaluator scores
- Failure handling: Return basic keyword match score with disclaimer

**Step 10: AI Results Integration**
- Input: AI service outputs for each module
- Processing: Node.js backend receives AI results, stores in MongoDB, serves to dashboards
- Output: Student dashboard shows gap analysis + recommendations; recruiter sees semantic match; mentor sees AI-suggested guidance
- Approach: Pass-through integration (Node.js orchestrates)
- API endpoint: Multiple existing Node.js endpoints enriched with AI data
- Vector storage: Results cached in MongoDB with TTL

### 9.4 Commit Specifications for AI Service

#### Commit AI-01: Python FastAPI Service Skeleton & Docker Setup
- **Commit ID:** `AI-01`
- **Message:** `feat(ai): initialize python fastapi microservice with health check and docker configuration`
- **Responsibilities:** Create `api/` directory, `main.py` with FastAPI app, `requirements.txt` (fastapi, uvicorn, pydantic, langchain, sentence-transformers, pdfplumber, python-docx, chromadb, python-dotenv), `Dockerfile`, `docker-compose.yml` additions
- **Files:** `api/main.py`, `api/requirements.txt`, `api/Dockerfile`, `docker-compose.yml`
- **Dependencies:** None
- **Acceptance Criteria:** `GET /health` returns `{"status": "ok", "version": "1.0.0"}` from Python service; Node.js can reach it via `AI_SERVICE_URL`
- **Testing:** Unit test for health endpoint; integration test from Node.js

#### Commit AI-02: Resume Text Extraction & Skill Extraction Endpoints
- **Commit ID:** `AI-02`
- **Message:** `feat(ai): implement resume parsing and skill extraction with taxonomy normalization`
- **Responsibilities:** `resume_parser.py`, `skill_extractor.py`, skill taxonomy constants (500+ skills), `/ai/parse-resume` and `/ai/extract-skills` endpoints, Node.js proxy in `server/src/services/ai-client.service.ts`
- **Files:** `api/services/resume_parser.py`, `api/services/skill_extractor.py`, `api/models/constants.py`, `api/routers/skills.py`, `server/src/services/ai-client.service.ts`
- **Dependencies:** `AI-01`, `FOUND-06` (cloud storage for resume retrieval)
- **Acceptance Criteria:** Uploading a PDF resume containing "React, Docker, PostgreSQL" returns `{ skills: ["React", "Docker", "PostgreSQL"] }` with canonical normalization
- **Testing:** Pytest unit tests with 5 sample resumes; integration test via Node.js proxy

#### Commit AI-03: Skill-Gap Analysis & Market Demand Endpoints
- **Commit ID:** `AI-03`
- **Message:** `feat(ai): implement skill-gap analysis and industry demand scoring endpoints`
- **Responsibilities:** `gap_analyzer.py`, `market_analyzer.py`, `/ai/skill-gap` and `/ai/market-skills` endpoints; Node.js route `GET /api/student/skill-gap`
- **Files:** `api/services/gap_analyzer.py`, `api/services/market_analyzer.py`, `api/routers/analysis.py`
- **Dependencies:** `AI-02`
- **Acceptance Criteria:** Given student skills `[React]` and job skills `[React, Node.js, Docker]`, returns `{ missing: [{skill:"Node.js", severity:"critical"}, {skill:"Docker", severity:"important"}], gap_score: 67 }`
- **Testing:** Pytest unit tests for gap calculation; integration tests with live job data

#### Commit AI-04: Semantic Embedding-Based Candidate-Job Matching
- **Commit ID:** `AI-04`
- **Message:** `feat(ai): implement semantic skill matching using sentence-transformers and chromadb`
- **Responsibilities:** `embeddings.py`, `vector_store.py`, `/ai/match-candidate` endpoint; ChromaDB vector store for job embeddings; Node.js integration in `recruiter-applicant.service.ts`
- **Files:** `api/services/embeddings.py`, `api/services/vector_store.py`, `api/routers/matching.py`
- **Dependencies:** `AI-02`, `REC-11` (removes fake scoring, needs replacement)
- **Acceptance Criteria:** Semantic match for a React developer vs a React job returns >80% score; vs an unrelated mechanical job returns <30%
- **Testing:** Pytest embedding tests; correlation test against expert-labeled match pairs

#### Commit AI-05: Personalized Course Recommendation Engine
- **Commit ID:** `AI-05`
- **Message:** `feat(ai): build course recommendation engine based on skill gaps and semantic similarity`
- **Responsibilities:** `recommendations.py`, `/ai/recommend-courses` endpoint; course description embeddings in ChromaDB; Node.js route `GET /api/student/recommendations`
- **Files:** `api/routers/recommendations.py`, `api/services/recommendations.py`
- **Dependencies:** `AI-03`, `STU-10`
- **Acceptance Criteria:** Student missing "Docker" receives Docker-tagged courses ranked by relevance; courses already enrolled are excluded
- **Testing:** Pytest unit tests; A/B comparison against simple tag-match baseline

#### Commit AI-06: AI-Generated Assessment Questions
- **Commit ID:** `AI-06`
- **Message:** `feat(ai): implement llm-based assessment question generation with mentor approval gate`
- **Responsibilities:** `llm_client.py` (LangChain + Gemini), `/ai/generate-assessment` endpoint; mentor approval flag; question deduplication via embeddings; Node.js admin route `POST /api/mentor/assessments/ai-generate`
- **Files:** `api/services/llm_client.py`, `api/routers/skills.py`
- **Dependencies:** `AI-01`, `MEN-05` (assessment model)
- **Acceptance Criteria:** Calling endpoint for skill="Python" returns 5 MCQ questions with correct answers and explanations; none duplicate existing bank questions
- **Testing:** Pytest structured output validation; mentor review workflow test

#### Commit AI-07: Mock Interview Engine — Session Start & Question Generation
- **Commit ID:** `AI-07`
- **Message:** `feat(ai): implement mock interview session manager with contextual question generation`
- **Responsibilities:** `interview_engine.py` with LangChain ConversationChain; session management (Redis or ChromaDB); `/ai/interview/start` and `/ai/interview/respond` endpoints; Node.js route `POST /api/student/interview/start`
- **Files:** `api/services/interview_engine.py`, `api/routers/interview.py`
- **Dependencies:** `AI-04`, `STU-20`
- **Acceptance Criteria:** Starting an interview for a "Full Stack Developer" role returns a contextual opening question; subsequent questions adapt based on previous answers
- **Testing:** Pytest conversation flow test with mocked LLM; session persistence test

#### Commit AI-08: Interview Response Evaluation & Feedback
- **Commit ID:** `AI-08`
- **Message:** `feat(ai): implement interview response evaluation with structured rubric scoring and feedback`
- **Responsibilities:** `evaluator.py`; `/ai/interview/evaluate` endpoint; structured rubric output (score, feedback, strong points, improvement areas); Node.js route `POST /api/student/interview/evaluate`
- **Files:** `api/services/evaluator.py`, `api/routers/interview.py`
- **Dependencies:** `AI-07`
- **Acceptance Criteria:** Submitting a correct technical answer scores 7-10/10 with positive feedback; an irrelevant answer scores <4/10 with constructive improvement suggestions
- **Testing:** Pytest rubric validation test; correlation test against human evaluator scores

#### Commit AI-09: AI Service Integration into Student & Recruiter Dashboards
- **Commit ID:** `AI-09`
- **Message:** `feat(integration): wire ai service outputs into student dashboard, recruiter applicant view, and mentor guidance`
- **Responsibilities:** Node.js `ai-client.service.ts` completes integration; Student dashboard shows skill gap widget; Recruiter applicant list uses semantic match scores; Mentor guidance page shows AI-suggested focus areas for students
- **Files:** `server/src/services/ai-client.service.ts`, `client/src/components/student/SkillGapWidget.tsx`, `client/src/components/recruiter/SemanticMatchBadge.tsx`
- **Dependencies:** `AI-03`, `AI-04`, `AI-05`
- **Acceptance Criteria:** Student dashboard displays skill gap analysis; recruiter sees semantic match scores instead of fake jitter scores
- **Testing:** Integration tests for each dashboard enrichment endpoint

#### Commit AI-10: AI Service Error Handling, Rate Limiting & Fallback Strategy
- **Commit ID:** `AI-10`
- **Message:** `feat(ai): add circuit breaker, rate limiting, and deterministic fallbacks for all ai endpoints`
- **Responsibilities:** Circuit breaker pattern for LLM API calls; rate limiting middleware (10 req/min per user for LLM endpoints); deterministic fallback for every AI endpoint (exact skill match, static question bank, pre-defined feedback templates); health monitoring dashboard
- **Files:** `api/middleware/rate_limiter.py`, `api/middleware/circuit_breaker.py`, `server/src/middleware/ai-fallback.middleware.ts`
- **Dependencies:** `AI-07`, `AI-08`, `AI-09`
- **Acceptance Criteria:** When LLM API is unavailable, all endpoints return deterministic fallback responses within 200ms; no 500 errors propagate to client
- **Testing:** Chaos test simulating LLM API outage; rate limit boundary test

### 9.5 Node.js to Python Integration Pattern

Create `server/src/services/ai-client.service.ts`:
```typescript
const AI_BASE = process.env.AI_SERVICE_URL ?? 'http://localhost:8000';

export async function callAI<T>(path: string, body: unknown): Promise<T> {
  const res = await axios.post(`${AI_BASE}${path}`, body, { timeout: 30_000 });
  return res.data;
}
```

All AI calls from Node.js services route through this single client, enabling easy circuit-breaker wrapping and URL swapping for Docker deployments.

### 9.6 Vector Database: ChromaDB (Local) → Pinecone (Production)

- **Development:** ChromaDB running locally inside the `api/` container. Zero cost, no external service needed.
- **Production:** Migrate to Pinecone (managed vector DB) for scalability. Same ChromaDB client interface via LangChain abstraction.
- **Collections:** `job_descriptions`, `skill_taxonomy`, `course_descriptions`, `question_bank`

### 9.7 Summary of AI Commits

| Commit | Title | Priority | Approach | Phase |
|--------|-------|----------|----------|-------|
| `AI-01` | FastAPI skeleton + Docker | P0 | Infrastructure | Phase 2 |
| `AI-02` | Resume parsing + skill extraction | P0 | Deterministic | Phase 2 |
| `AI-03` | Skill-gap + market analysis | P0 | Deterministic | Phase 2 |
| `AI-04` | Semantic candidate-job matching | P0 | Embeddings (AI) | Phase 2 |
| `AI-05` | Course recommendation engine | P0 | Deterministic + Embeddings | Phase 2 |
| `AI-06` | AI assessment generation | P1 | LLM | Phase 2 |
| `AI-07` | Mock interview session engine | P0 | LLM | Phase 2 |
| `AI-08` | Interview response evaluation | P0 | LLM | Phase 2 |
| `AI-09` | Dashboard AI integration | P0 | Integration | Phase 2 |
| `AI-10` | Error handling + fallbacks | P0 | Infrastructure | Phase 2 |

---

## 10. Background Scraper Refactoring (SCR-01)

### 10.1 Overview & Rationale

The existing Internshala scraper runs synchronously within the Node.js request lifecycle, causing the API to block for 10–30 seconds per scrape call and timing out on slow networks. The scraper must be moved to a background worker on a fixed schedule with results cached in MongoDB.

**Current problem:**
- Scraper runs synchronously in-request, blocking the event loop for up to 30s
- No caching: every `/api/student/jobs` call re-scrapes Internshala
- No retry logic on network failure
- No scheduling: runs only when users trigger it

**Proposed solution:** BullMQ + Redis background worker that scrapes on a 6-hour cron schedule and writes results to a MongoDB `scraped_jobs` collection with a 6-hour TTL index. API endpoints read from MongoDB cache; fresh data is never more than 6 hours old.

### 10.2 Architecture

```
Request → GET /api/student/jobs
            │
            ▼
  MongoDB scraped_jobs (TTL index 6h)
    ├── Cache HIT  → return cached results immediately
    └── Cache MISS → trigger manual BullMQ job + return stale or empty

BullMQ Scheduler (every 6h)
  └── ScrapeWorker
        ├── Puppeteer / axios scrape Internshala
        ├── Parse & normalize job listings
        ├── Upsert into MongoDB scraped_jobs
        └── Emit "scrape_complete" event (optional Redis pub/sub)
```

### 10.3 Commit SCR-01: Synchronous Scraper → BullMQ Background Worker

#### Commit SCR-01: Internshala Background Scraper with BullMQ & Redis Cache

- **Commit ID:** `SCR-01`
- **Suggested Commit Message:** `feat(scraper): migrate synchronous internshala scraper to bullmq background worker with 6h cache`
- **Priority:** P0
- **Responsibilities:**
  - Install BullMQ (`bullmq`) and Redis client (`ioredis`) in `server/`
  - Create `server/src/jobs/scraper.worker.ts` — BullMQ worker that runs the Internshala scrape logic
  - Create `server/src/jobs/scraper.queue.ts` — BullMQ queue definition and 6-hour repeatable job registration
  - Create `server/src/models/scraped-job.model.ts` — Mongoose schema with TTL index (`expireAfterSeconds: 21600`)
  - Refactor `server/src/services/scraper.service.ts` — remove synchronous scrape call; replace with MongoDB cache read
  - Update `server/src/routes/student.routes.ts` — `GET /api/student/jobs` now reads from cache only
  - Add Redis connection config to `server/src/config/env.ts` (`REDIS_URL`)
  - Register the queue and start the worker in `server/src/app.ts` on startup
- **Files:**
  - `server/src/jobs/scraper.worker.ts` (new)
  - `server/src/jobs/scraper.queue.ts` (new)
  - `server/src/models/scraped-job.model.ts` (new)
  - `server/src/services/scraper.service.ts` (refactored)
  - `server/src/config/env.ts` (add `REDIS_URL`)
  - `server/src/app.ts` (register queue/worker)
  - `docker-compose.yml` (add `redis` service)
- **Dependencies:** None (self-contained refactor; no FOUND dependency)
- **Acceptance Criteria:**
  - `GET /api/student/jobs` returns cached results in <100ms after first scrape completes
  - Scraper worker runs automatically every 6 hours without any user request trigger
  - If Redis/BullMQ is unavailable, `GET /api/student/jobs` gracefully falls back to a direct synchronous scrape (degraded mode, no crash)
  - MongoDB `scraped_jobs` documents auto-expire after 6 hours via TTL index
  - Worker logs include: job start, item count scraped, upsert count, duration
- **Testing:**
  - Unit test: `scraper.service.ts` reads from MongoDB cache when documents exist and are not expired
  - Unit test: cache-miss triggers a BullMQ job addition (mock BullMQ)
  - Integration test: worker runs scrape logic and upserts into in-memory MongoDB
  - Integration test: TTL index is registered on `scraped_jobs` collection
  - Load test: 50 concurrent `GET /api/student/jobs` calls all return <100ms with cache warm

### 10.4 BullMQ Queue & Worker Implementation Outline

**`scraper.queue.ts`:**
```typescript
import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis';

export const scraperQueue = new Queue('scraper', { connection: redisConnection });

// Register repeatable job: every 6 hours
export async function registerScraperCron() {
  await scraperQueue.add(
    'internshala-scrape',
    {},
    { repeat: { pattern: '0 */6 * * *' }, jobId: 'internshala-scrape-cron' }
  );
}
```

**`scraper.worker.ts`:**
```typescript
import { Worker } from 'bullmq';
import { scrapeInternshala } from '../services/scraper.service';
import { ScrapedJob } from '../models/scraped-job.model';
import { redisConnection } from '../config/redis';

export const scraperWorker = new Worker(
  'scraper',
  async (job) => {
    const listings = await scrapeInternshala();
    for (const listing of listings) {
      await ScrapedJob.findOneAndUpdate(
        { externalId: listing.externalId },
        { ...listing, scrapedAt: new Date() },
        { upsert: true, new: true }
      );
    }
    console.log(`[Scraper] Upserted ${listings.length} jobs`);
  },
  { connection: redisConnection }
);
```

**`scraped-job.model.ts`:**
```typescript
const ScrapedJobSchema = new Schema({
  externalId: { type: String, required: true, unique: true },
  title: String,
  company: String,
  location: String,
  skills: [String],
  stipend: String,
  duration: String,
  applyUrl: String,
  scrapedAt: { type: Date, default: Date.now, index: { expireAfterSeconds: 21600 } }
});
```

### 10.5 Docker Compose Addition

```yaml
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: unless-stopped

volumes:
  redis_data:
```

### 10.6 Scraper Refactor Summary

| Aspect | Before (SCR-00) | After (SCR-01) |
|--------|-----------------|----------------|
| Trigger | Per user request (synchronous) | BullMQ cron every 6 hours |
| Latency | 10–30s per request | <100ms (MongoDB cache read) |
| Data freshness | Real-time (unreliable) | Max 6 hours stale |
| Failure mode | Request timeout / 500 error | Graceful fallback to stale cache |
| Scalability | Blocks event loop | Isolated worker process |
| Infrastructure | None | Redis + BullMQ |
