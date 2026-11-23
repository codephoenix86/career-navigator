# Career Navigator (Major Project) — Master Architecture & Implementation Roadmap

## 1. Project Overview

**Career Navigator (Smart Internship Portal)** is a comprehensive full-stack platform designed to bridge the gap between academic education and industry employment. It connects three distinct stakeholder roles:

1. **Students:** Discover internships, evaluate career readiness, identify skill deficiencies, follow curated learning roadmaps, enroll in mentor-led courses, and track multi-stage applications.
2. **Recruiters:** Post and manage internship opportunities, filter applicant pools, evaluate candidate suitability via skill-matching metrics, and update hiring pipeline stages.
3. **Mentors:** Author and publish structured courses, conduct interactive live video/demo sessions, evaluate student performance, and guide learning journeys.

The project originated as an undergraduate minor project at the **Indian Institute of Information Technology (IIIT) Sonepat**. This documentation outlines the transition from the minor-project proof-of-concept into an enterprise-grade, scalable, reliable, and demonstrably intelligent major project.

---

## 2. Official Project Objectives

### Objective 1 — Student Career Readiness

Enable students to achieve measurable career readiness by providing:

- **Skill Profiling:** AI-driven extraction and mapping of demonstrated skills from resumes and completed work.
- **Skill-Gap Analysis:** Automated identification of gaps between a student's current skill set and industry-demanded skills for target roles.
- **Personalized Learning Paths:** Dynamic, AI-generated roadmaps recommending the precise next steps a student should take.
- **Course Recommendations:** Context-aware suggestions for mentor-led courses and external resources aligned with identified gaps.
- **Assessments:** Persistent, verifiable quizzes and coding challenges that produce validated skill badges upon completion.
- **AI Mock Interviews:** LLM-powered conversational interview sessions with question generation, response evaluation, and actionable feedback.

### Objective 2 — Integrated Ecosystem

Create a connected platform where every stakeholder role amplifies the others:

- **Mentors** receive AI-synthesized performance dashboards and progress insights about their enrolled students, enabling targeted, data-driven guidance rather than generic advice.
- **Recruiters** post internship opportunities with explicit skill requirements and use AI-powered semantic candidate-job matching to surface the most suitable applicants from the pool — replacing manual filtering with ranking backed by embedding similarity.

---

## 3. Approved Project Scope

### Scope 1 — Student

| Feature | Description |
| --- | --- |
| AI Skill Profiling | Extract, normalize, and persist skills from student resumes using NLP |
| Skill-Gap Analysis | Compare extracted skills against role-required skills; surface gaps |
| Personalized Learning Paths | AI-generated ordered roadmaps tailored to each student's gaps |
| Course Recommendations | Suggest relevant mentor-led courses and external content |
| Assessments | Persistent quiz creation, submission, scoring, and badge issuance |
| Progress Tracking | Track course module completion, assessment scores, and application stage |
| AI Mock Interviews | LLM-driven interview sessions with structured evaluation and feedback |

### Scope 2 — Mentor & Recruiter

| Role | Feature | Description |
| --- | --- | --- |
| Mentor | Performance Monitoring | Real-time dashboards showing student skill growth, assignment completion, and engagement |
| Mentor | Progress & Improvement Tracking | Historical trend views per student across modules and assessments |
| Mentor | Targeted Guidance | AI-summarized student profiles to inform personalized recommendations |
| Recruiter | Internship Posting | Full CRUD for internship listings including role, stipend, duration, and skill requirements |
| Recruiter | Skill Specification | Structured skill-requirement fields per listing used by the matching engine |
| Recruiter | Applicant Review | Pipeline-stage Kanban with resume preview, profile drawer, and status updates |
| Recruiter | AI Candidate Matching | Semantic embedding-based ranking of applicants against job requirements |

### Scope 3 — AI Services

| AI Capability | Description |
| --- | --- |
| Skill Extraction | Parse resumes (PDF/DOCX) and extract skill entities deterministically |
| Market-Skill Analysis | Aggregate and analyze industry-demanded skills from scraped internship postings |
| Personalized Recommendations | Generate tailored learning path and course suggestions per student profile |
| Candidate-Job Matching | Compute semantic similarity between applicant skill vectors and job requirement vectors |
| Interview Generation & Evaluation | Generate contextual interview questions; evaluate responses for relevance and depth |

---

## 4. Approved Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | Next.js | SSR/SSG framework for the web client |
| **Frontend** | React.js | Component model and UI rendering |
| **Frontend** | TypeScript | Static typing across the entire frontend codebase |
| **Frontend** | Tailwind CSS | Utility-first styling system |
| **Backend** | Node.js | Server-side JavaScript runtime |
| **Backend** | Express.js | HTTP server and routing framework |
| **Backend** | PostgreSQL | Primary relational database |
| **Backend** | Redis | Caching layer and background job queue |
| **AI Services** | Python | AI microservice language |
| **AI Services** | FastAPI | High-performance async REST framework for AI endpoints |
| **AI Services** | LangChain | LLM orchestration, prompt management, and chain composition |
| **AI Services** | LLMs | Large Language Models for question generation and response evaluation |
| **AI Services** | Embeddings | Semantic vector representations for skill and job-description matching |
| **AI Services** | Vector DB | Efficient similarity search over embedding spaces |
| **Other** | REST APIs | Interface contract between frontend, backend, and AI service |
| **Other** | Git / GitHub | Version control and collaboration |
| **Other** | Docker | Containerization of backend and AI service components |

> [!WARNING]
> **Technology Discrepancy:** The current repository uses **React + Vite** (not Next.js) and **MongoDB** (not PostgreSQL). Redis and the Python/FastAPI AI service are also absent from the current codebase. See [00-project-audit.md](./00-project-audit.md) for the full technology discrepancy analysis and migration/deferral plan.

---

## 5. Official Project Timeline

| Phase | Name | Period | Status |
| --- | --- | --- | --- |
| **Phase 1** | Core Platform Development | Aug – Sep 2026 | ✅ **COMPLETED** (carry-forward items addressed in Phase 2) |
| **Phase 2** | AI-Powered Feature Integration | Oct – Dec 2026 | 🔄 **IN PROGRESS** (current phase) |

---

## 6. Phase 1 Audit: Completed vs. Carry-Forward

The following table summarizes what was actually delivered in the minor project (Phase 1) and what must be addressed in the major project (Phase 2):

| Feature | Phase 1 Status | Carry-Forward? |
| --- | --- | --- |
| Authentication (Argon2id, JWT rotation, Google OAuth) | ✅ Completed | No |
| Role-Based Access Control (student / recruiter / mentor guards) | ✅ Completed | No |
| Student Profile (education, skills, socials) | ✅ Completed | No |
| Internship CRUD (recruiter create/update/delete/list) | ✅ Completed | No |
| Application Submission & Multi-Stage Kanban Tracker | ✅ Completed | No |
| Course Creation (mentor-authored hierarchical modules) | ✅ Completed | No |
| Live Session Management (scheduling, links) | ✅ Completed | No |
| Public Directories (internship search, mentor/recruiter listings) | ✅ Completed | No |
| Assessment Persistence (backend model + submission endpoint) | ⚠️ Frontend only | **Yes — STU-13, STU-14** |
| Course Module Progress Tracking | ⚠️ Missing endpoint | **Yes — STU-16, STU-17** |
| Mentor Mock Data Replacement | ❌ 100% mock arrays | **Yes — MEN-01..MEN-08** |
| Recruiter Listing Slice Fix (`.slice(0,3)`) | ❌ Broken | **Yes — REC-01** |
| Resume Cloud Storage (Cloudinary / S3) | ❌ Ephemeral disk | **Yes — FOUND-06** |
| Automated Test Suite (Vitest + Supertest) | ❌ Missing | **Yes — FOUND-12..14** |

---

## 7. Major-Project Deliverables (Phase 2)

The following are the key engineering deliverables for the major project, constituting the official Phase 2 scope:

1. **AI Skill Extraction Service** — Python/FastAPI microservice (`api/`) implementing PDF/DOCX text extraction, NLP-based skill entity recognition, and normalization against a canonical skill taxonomy.
2. **Skill-Gap Analysis Engine** — Deterministic comparison of a student's extracted skill set against role-required skills, producing a prioritized gap list and a coverage score.
3. **AI Mock Interview Module** — LLM-driven session engine generating contextual questions from a student's profile and target role, capturing responses, and producing structured evaluation reports.
4. **Semantic Candidate-Job Matching** — Embedding-based similarity scoring (cosine distance) between applicant skill vectors and recruiter-specified job requirement vectors, replacing all hardcoded and string-intersection-based approaches.
5. **Mentor Performance Dashboard** — Real database-backed analytics API surfacing per-student skill growth, assignment completion rates, and session attendance — replacing all mock arrays.
6. **Real Recruiter Analytics** — Dynamic applicant funnel metrics, stage conversion rates, and filtered candidate export; pagination replacing the artificial `.slice(0, 3)` limit.
7. **Persistent Assessments & Verified Badges** — Backend assessment model, submission endpoint, automated scoring, and badge issuance with tamper-evident metadata.
8. **Course Module Completion Tracking** — Completion status API and progress bar UI for every module within a course enrollment.
9. **Background Scraper & Cache** — BullMQ/Redis worker executing scheduled Internshala scraping, storing results with TTL indexing, eliminating synchronous scraping on user requests.
10. **CI/CD Pipeline & Test Suite** — GitHub Actions workflow running Vitest unit tests, Supertest integration tests, and `tsc --noEmit` on every pull request; minimum 80% coverage on business services.

---

## 8. Role-Wise Roadmap Links

| Document | Purpose | Status |
| --- | --- | --- |
| [00-project-audit.md](./00-project-audit.md) | Exhaustive technical audit, code-level evidence, technology discrepancy analysis, carry-forward plan | **Pending** |
| [01-foundation-and-integration.md](./01-foundation-and-integration.md) | Shared core infrastructure: cloud storage, security hardening, Redis, Python AI service foundation, CI/CD | **Pending** |
| [02-student.md](./02-student.md) | Student experience: AI skill profiling, skill-gap analysis, learning paths, persistent assessments, mock interviews, course progress | **Pending** |
| [03-recruiter.md](./03-recruiter.md) | Recruiter portal & ATS: internship lifecycle, semantic candidate matching, applicant ranking, analytics | **Pending** |
| [04-mentor.md](./04-mentor.md) | Mentor module: persistent assignments, real student progress analytics, evaluation grading, performance dashboard | **Pending** |

---

## 9. AI Architecture Overview

The AI layer is implemented as a **standalone Python FastAPI microservice** located in the `api/` directory. The Node.js/Express backend communicates with this service exclusively via authenticated internal HTTP calls. The frontend never contacts the AI service directly.

### AI Pipeline

```mermaid
flowchart TD
    A["Resume Upload\n(PDF / DOCX)"] --> B["Text Extraction\n(pdfminer / python-docx)\nDeterministic"]
    B --> C["Skill Extraction\n(spaCy NER + regex patterns)\nDeterministic"]
    C --> D["Skill Normalization\n(canonical taxonomy lookup)\nDeterministic"]
    D --> E["Skill-Gap Analysis\n(set comparison vs. role requirements)\nDeterministic"]
    E --> F["Semantic Matching\n(text-embedding-3-small + cosine similarity)\nEmbedding Model"]
    F --> G["Personalized Recommendations\n(LLM: ranked courses + roadmap steps)\nLLM"]
    G --> H["AI Assessment Generation\n(LLM: question bank per skill topic)\nLLM"]
    H --> I["Mock Interview Session\n(LLM: multi-turn dialogue + probing)\nLLM"]
    I --> J["Interview Evaluation\n(LLM: rubric scoring + feedback report)\nLLM"]
```

### Pipeline Step Reference

| Step | Input | Output | Approach |
| --- | --- | --- | --- |
| **Text Extraction** | Uploaded PDF or DOCX binary | Raw text string | Deterministic (pdfminer / python-docx) |
| **Skill Extraction** | Raw resume text | Unordered list of raw skill tokens | Deterministic (spaCy NER + regex) |
| **Skill Normalization** | Raw skill tokens | Canonical skill IDs from taxonomy | Deterministic (lookup + fuzzy match) |
| **Skill-Gap Analysis** | Canonical skills vs. role requirements | Gap list with priority score | Deterministic (set difference + weighting) |
| **Semantic Matching** | Student skill embedding, job requirement embedding | Cosine similarity score (0–1) | Embedding model (text-embedding-3-small) |
| **Recommendations** | Gap list + market skill data | Ordered course + roadmap suggestions | LLM (GPT-4o / Gemini) |
| **Assessment Generation** | Skill topic + difficulty level | Multi-choice question bank | LLM |
| **Mock Interview** | Student profile + target role | Multi-turn question-answer session | LLM (stateful conversation) |
| **Interview Evaluation** | Transcript + rubric | Per-dimension scores + feedback report | LLM |

---

## 10. Overall Implementation Progress

### Foundation

- [ ] `FOUND-01` — Shared TypeScript Contracts & DTOs
- [ ] `FOUND-02` — API Response Standardization & Error Middleware
- [ ] `FOUND-03` — Cloud Object Storage Integration (Cloudinary / S3)
- [ ] `FOUND-04` — Token Storage Harmonization & Route Guard Hardening
- [ ] `FOUND-05` — Mongo Parameter Validation Middleware
- [ ] `FOUND-06` — Resume & Avatar Cloud Storage Migration (fix ephemeral disk)
- [ ] `FOUND-07` — Database Indexing Optimization & Compound Constraints
- [ ] `FOUND-08` — Unified Notification System (Student, Recruiter, Mentor)
- [ ] `FOUND-09` — Redis Integration & BullMQ Worker Setup
- [ ] `FOUND-10` — Python FastAPI AI Service Scaffold (`api/` directory)
- [ ] `FOUND-11` — Internal HTTP Client: Node.js → FastAPI authentication
- [ ] `FOUND-12` — Vitest & Supertest Testing Framework Setup
- [ ] `FOUND-13` — GitHub Actions CI Workflow Setup
- [ ] `FOUND-14` — Minimum 80% coverage enforcement on business services

### Bug Fixes

- [ ] `FIX-01` — Recruiter Resume Preview Origin Mismatch Fix
- [ ] `FIX-02` — Remove Hardcoded Recruiter Listing Slicing (`.slice(0, 3)`)
- [ ] `FIX-03` — Deprecate Dead Frontend Services (`matchService.ts`, `authService.ts`)
- [ ] `FIX-04` — Resolve Inverted Student Match Calculation in UI

### Student (STU)

- [ ] `STU-01` — Student Profile: Skills section UI & persistence
- [ ] `STU-02` — Resume Upload to Cloud Storage (Cloudinary/S3)
- [ ] `STU-03` — Resume Cloud URL persistence to user document
- [ ] `STU-04` — Internship Faceted Search (location, stipend, duration filters)
- [ ] `STU-05` — Internship Search Results pagination
- [ ] `STU-06` — Standardized Skill Match Score display (replace conflicting formulas)
- [ ] `STU-07` — Application Timeline & Stage History view
- [ ] `STU-08` — Course Catalog: enrollment flow & enrollment persistence
- [ ] `STU-09` — Course Module Player (video + text content rendering)
- [ ] `STU-10` — Course Module Completion: mark-complete button & API
- [ ] `STU-11` — Overall Course Progress Bar
- [ ] `STU-12` — Learning Roadmap: static display per career goal
- [ ] `STU-13` — Assessment: backend model (quiz questions, options, correct answers)
- [ ] `STU-14` — Assessment: submission endpoint + server-side scoring
- [ ] `STU-15` — Assessment: score persistence & history view
- [ ] `STU-16` — Course module progress tracking API endpoint
- [ ] `STU-17` — Module progress UI (checkmark / progress bar per module)
- [ ] `STU-18` — Verified Badge issuance on assessment pass
- [ ] `STU-19` — Badge display on student public profile
- [ ] `STU-20` — AI Mock Interview: session creation & question stream (AI-01..AI-08 required)
- [ ] `STU-21` — AI Mock Interview: response capture & turn management
- [ ] `STU-22` — AI Mock Interview: evaluation report view

### Recruiter (REC)

- [ ] `REC-01` — Remove `.slice(0, 3)` limit from student/applicant listing
- [ ] `REC-02` — Internship listing pagination (server-side)
- [ ] `REC-03` — Skill Requirements field on internship create/edit form
- [ ] `REC-04` — Skill Requirements persistence to internship document
- [ ] `REC-05` — Applicant Profile Drawer (resume preview, skills, education)
- [ ] `REC-06` — Fix resume preview URL (origin mismatch)
- [ ] `REC-07` — Applicant Pipeline Kanban: drag-and-drop stage update
- [ ] `REC-08` — Applicant stage history log
- [ ] `REC-09` — Applicant filter by skill / status
- [ ] `REC-10` — Applicant export (CSV) with current stage
- [ ] `REC-11` — Semantic Candidate-Job Matching (replace string-intersection; requires AI-05)
- [ ] `REC-12` — Applicant ranking by AI match score
- [ ] `REC-13` — Match score display on applicant card
- [ ] `REC-14` — Recruiter analytics: application volume over time
- [ ] `REC-15` — Recruiter analytics: funnel stage conversion rates
- [ ] `REC-16` — Recruiter analytics: top skills in applicant pool
- [ ] `REC-17` — Interview scheduling: slot creation & calendar invite
- [ ] `REC-18` — Interview scheduling: student notification
- [ ] `REC-19` — AI-generated candidate summary for recruiter (requires AI-05, AI-06)
- [ ] `REC-20` — Bulk applicant ranking on listing open (background job via BullMQ)

### Mentor (MEN)

- [ ] `MEN-01` — Assignment model: schema definition (title, description, dueDate, courseId)
- [ ] `MEN-02` — Assignment CRUD API endpoints
- [ ] `MEN-03` — Mentor assignment list UI (replace `MOCK_ASSIGNMENTS`)
- [ ] `MEN-04` — Student submission model: schema + upload to cloud storage
- [ ] `MEN-05` — Submission list view for mentor per assignment
- [ ] `MEN-06` — Grading endpoint: mentor submits score + feedback
- [ ] `MEN-07` — Mentor performance dashboard: real student progress analytics API
- [ ] `MEN-08` — Mentor dashboard UI (replace `MOCK_TRAININGS`, `MOCK_MESSAGES`)

### AI Foundation (AI)

- [ ] `AI-01` — FastAPI service bootstrap: health endpoint, CORS, internal auth header
- [ ] `AI-02` — PDF text extraction endpoint (`POST /parse/resume`)
- [ ] `AI-03` — DOCX text extraction endpoint
- [ ] `AI-04` — Skill extraction + normalization endpoint (`POST /skills/extract`)
- [ ] `AI-05` — Skill-gap analysis endpoint (`POST /skills/gap`)
- [ ] `AI-06` — Semantic embedding generation endpoint (`POST /embed`)
- [ ] `AI-07` — Candidate-job similarity scoring endpoint (`POST /match/candidate-job`)
- [ ] `AI-08` — Personalized course recommendation endpoint (`POST /recommend/courses`)
- [ ] `AI-09` — Mock interview session: start + question generation (`POST /interview/start`)
- [ ] `AI-10` — Mock interview: evaluation report generation (`POST /interview/evaluate`)

### Scraper (SCR)

- [ ] `SCR-01` — BullMQ/Redis scheduled worker for background Internshala ingestion with TTL cache

---

## 11. Major Project Scope Coverage

The table below traces every officially approved project requirement to its responsible module, TODO document reference, priority, planned delivery phase, and current status.

| Official Requirement | Responsible Module | TODO Reference | Priority | Planned Phase | Status |
| --- | --- | --- | --- | --- | --- |
| Student skill profiling | Student | [02-student.md](./02-student.md) | P0 | Phase 2 | Planned |
| AI skill extraction | Student / AI | [01-foundation-and-integration.md](./01-foundation-and-integration.md) | P0 | Phase 2 | Planned |
| Industry skill analysis (market demand) | AI / Student | [01-foundation-and-integration.md](./01-foundation-and-integration.md) | P0 | Phase 2 | Planned |
| Skill-gap analysis | AI / Student | [01-foundation-and-integration.md](./01-foundation-and-integration.md), [02-student.md](./02-student.md) | P0 | Phase 2 | Planned |
| Personalized learning paths | Student | [02-student.md](./02-student.md) | P0 | Phase 2 | Partially Implemented (static roadmap exists; AI-driven version Planned) |
| Course recommendations | Student / Mentor | [02-student.md](./02-student.md) | P0 | Phase 2 | Partially Implemented (catalog exists; AI-ranked recs Planned) |
| Assessments | Student / Mentor | [02-student.md](./02-student.md), [04-mentor.md](./04-mentor.md) | P0 | Phase 2 | Partially Implemented (frontend only; persistence missing) |
| AI mock interviews | Student / AI | [01-foundation-and-integration.md](./01-foundation-and-integration.md), [02-student.md](./02-student.md) | P0 | Phase 2 | Planned |
| Interview evaluation & feedback | AI / Student | [01-foundation-and-integration.md](./01-foundation-and-integration.md) | P0 | Phase 2 | Planned |
| Mentor performance monitoring | Mentor | [04-mentor.md](./04-mentor.md) | P1 | Phase 2 | Planned (currently 100% mock data) |
| Targeted mentor guidance (AI-assisted) | Mentor | [04-mentor.md](./04-mentor.md) | P1 | Phase 2 | Planned |
| Internship posting by recruiter | Recruiter | [03-recruiter.md](./03-recruiter.md) | P0 | Phase 1 ✅ | Implemented |
| Job requirement / skill specification | Recruiter | [03-recruiter.md](./03-recruiter.md) | P0 | Phase 2 | Partially Implemented (field missing from form/model) |
| AI candidate-job matching | Recruiter / AI | [01-foundation-and-integration.md](./01-foundation-and-integration.md), [03-recruiter.md](./03-recruiter.md) | P0 | Phase 2 | Planned (current impl. is string-intersection stub) |
| Progress dashboards (all roles) | All Roles | [01-foundation-and-integration.md](./01-foundation-and-integration.md) – [04-mentor.md](./04-mentor.md) | P1 | Phase 2 | Partially Implemented (student Kanban exists; mentor/recruiter dashboards are mock) |

---

## 12. Definition of Done (DoD)

A commit, task, or feature is considered **Done** only when it satisfies all of the following criteria:

1. **Architecture & Design:**
   - Adheres strictly to the Controller-Service-Repository pattern.
   - Uses shared TypeScript types/DTOs without duplicated interface declarations.
   - Contains no hardcoded mock data in production paths.
2. **Code Quality & Typing:**
   - Passes static type checking (`tsc --noEmit`) with zero errors on both client and server.
   - Passes ESLint linting with zero warnings or errors.
   - Functions and endpoints have explicit return types and JSDoc explanations.
3. **Security & Validation:**
   - All input bodies and route parameters are validated using Zod schemas.
   - Unauthenticated access to sensitive or cross-role data is strictly prevented.
   - File uploads validate MIME type and size boundaries; no files written to ephemeral local disks.
4. **Automated Testing:**
   - Every new service method includes unit tests covering success, failure, and edge cases.
   - Every new REST endpoint has integration test coverage verifying HTTP status codes and response structures.
   - Minimum code coverage target: **80% on business services**, **100% on security middleware**.
5. **Documentation & Validation:**
   - API endpoints are documented with request/response examples.
   - Changes are verified against live backend and browser client without console warnings or network errors.
