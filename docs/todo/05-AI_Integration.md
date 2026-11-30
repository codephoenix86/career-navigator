### Phase 1: Python AI Microservice Foundation & Node.js Bridge

#### Commit 1 — `AI-01`: Bootstrap Python FastAPI Service with `uv` & Docker

- **Commit Message:** `feat(ai): initialize python fastapi microservice with uv, internal auth, and docker`
- **Responsibilities:**
- Initialize the `api/` directory using `uv init` and configure `pyproject.toml` + `uv.lock` with core packages (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `python-dotenv`, `langchain`, `langchain-google-genai`, `sentence-transformers`, `chromadb`, `pdfplumber`, `python-docx`) .
- Build `api/main.py` with CORS middleware, an internal `X-API-Key` header verification dependency so only the Node.js server can invoke AI routes, and a `GET /health` endpoint .
- Create `api/Dockerfile` (using `ghcr.io/astral-sh/uv`) and add the `api` service to root `docker-compose.yml` .
- **Outcomes:**
- Independent Python microservice runs locally on port `8000` via `uv run uvicorn main:app --reload` and in Docker, returning `{"status": "ok", "version": "1.0.0"}` on `GET /health` .

#### Commit 2 — `AI-02`: Core Gemini LLM, `sentence-transformers`, & ChromaDB Clients

- **Commit Message:** `feat(ai): configure gemini llm client, local sentence-transformers, and chromadb store`
- **Responsibilities:**
- Create `api/services/llm_client.py` initializing `ChatGoogleGenerativeAI` (Gemini) with temperature presets (low temperature `0.1` for structured extraction/evaluation, `0.6` for interview dialogue) .
- Create `api/services/embeddings.py` loading a local `sentence-transformers` model (`all-MiniLM-L6-v2`) with singleton caching so weights load once at startup .
- Create `api/services/vector_store.py` initializing persistent local ChromaDB collections (`job_descriptions`, `skill_taxonomy`, `course_descriptions`, `question_bank`) .
- Define shared Pydantic request/response contracts in `api/models/schemas.py` .
-
- **Outcomes:**
- Reusable AI infrastructure layer ready for all downstream endpoints with zero external embedding API costs and persistent local vector storage .
-

#### Commit 3 — `AI-03`: Node.js AI HTTP Client & Fallback Middleware

- **Commit Message:** `feat(server): add typed ai-client service with timeouts and fallback wrapper`
- **Responsibilities:**
- Create `server/src/services/ai-client.service.ts` wrapping Axios calls to `AI_SERVICE_URL` with the `X-API-Key` header and configurable timeouts .
- Add `callAIWithFallback<T>(path, payload, fallbackFn)` so any timeout, 5xx error, or offline Python container automatically executes a deterministic fallback instead of failing user requests .
- Add `AI_SERVICE_URL` and `AI_SERVICE_API_KEY` to `server/src/config/env.ts` .
- **Outcomes:**
- Single, resilient gateway between Express and FastAPI that guarantees zero 500 crashes on the Node.js server if the AI container is cold-starting or offline .
-

### Phase 2: Structured Resume Parsing & Skill Extraction

#### Commit 4 — `AI-04`: PDF/DOCX Text Extraction & LangChain Gemini Structured Parser

- **Commit Message:** `feat(ai): implement resume text extraction and langchain structured gemini parser`
- **Responsibilities:**
- Create `api/services/resume_parser.py` to extract raw text from base64 or uploaded PDF (`pdfplumber`) and DOCX (`python-docx`) files .
- Create `api/services/skill_extractor.py` using LangChain's `.with_structured_output(ParsedResumeSchema)` with Gemini to extract normalized skills, education, projects, experience summary, and coding profile URLs (`GitHub`, `LinkedIn`, `LeetCode`), cross-checked against canonical skill aliases in `api/models/constants.py` .
- Expose `POST /ai/parse-resume` and `POST /ai/extract-skills` in `api/routers/skills.py` .
- **Outcomes:**
- Uploading any PDF/DOCX resume returns clean, canonicalized JSON (`skills`, `education`, `projects`, `links`, `confidence_score`) instead of empty stub arrays .

#### Commit 5 — `STU-03`: Wire Node.js Resume Upload & Parse Route to FastAPI

- **Commit Message:** `feat(student): integrate fastapi structured resume parser into student profile service`
- **Responsibilities:**
- Create `server/src/services/resume-parser.service.ts` to read the uploaded file buffer (supporting both current local disk uploads and incoming Cloudinary URLs once teammate's `FOUND-06` merges) and forward it to `POST /ai/parse-resume` .
- Replace `parseResumeStub` in `server/src/services/student-profile.service.ts` and wire `POST /api/student/resume/parse` .
- **Outcomes:**
- Node.js backend persists real extracted resume metadata onto the student's `User` document and falls back gracefully if parsing fails .

#### Commit 6 — `STU-04`: Student Resume Extraction Review & One-Click Profile Sync UI

- **Commit Message:** `feat(student): build resume extraction review cards and one-click skill sync ui`
- **Responsibilities:**
- Upgrade `client/src/pages/students/ResumePage.tsx` and `client/src/components/ResumeUpload.tsx` to display extracted skills, education, and project chips after parsing .
- Allow students to toggle individual extracted skills and click **Sync with Profile** to merge them into `User.studentSkills` and `codingProfiles` without duplicates .
-
- **Outcomes:**
- Complete end-to-end resume intelligence workflow from file upload to verified profile skill tags .
-

### Phase 3: Skill-Gap & Market Demand Intelligence

#### Commit 7 — `AI-05`: Skill-Gap Severity & Market Demand Analysis Endpoints

- **Commit Message:** `feat(ai): implement skill-gap severity scoring and market skill demand endpoints`
- **Responsibilities:**
- Create `api/services/gap_analyzer.py` to compare student skills against target job requirements and market demand weights, categorizing missing skills as `critical`, `important`, or `optional` with an overall `gap_score` (`0–100`) .
- Create `api/services/market_analyzer.py` to compute top in-demand skills and frequency trends from job postings .
- Expose `POST /ai/skill-gap` and `POST /ai/market-skills` in `api/routers/analysis.py` .
-
- **Outcomes:**
- FastAPI computes prioritized skill deficiencies and real-time market demand metrics across domains .
-

#### Commit 8 — `STU-22`: Student Dashboard AI Skill-Gap Widget

- **Commit Message:** `feat(student): add ai skill-gap widget with 24h cache to student dashboard`
- **Responsibilities:**
- Add `GET /api/student/skill-gap` in `server/src/controllers/student-portal.controller.ts` aggregating the student's skills against active/bookmarked jobs, calling `POST /ai/skill-gap`, and caching the result for 24 hours .
- Build `client/src/components/student/SkillGapWidget.tsx` and mount it in `client/src/pages/students/DashboardHome.tsx` showing top 3 missing critical skills, demand scores, and direct course links .
-
- **Outcomes:**
- Students immediately see their highest-impact skill gaps on their home dashboard without redundant AI calls .
-

#### Commit 9 — `REC-20`: Recruiter Dashboard Market Skill Insights Panel

- **Commit Message:** `feat(recruiter): add market skill demand insights panel to recruiter overview`
- **Responsibilities:**
- Add `GET /api/recruiter/market-insights` proxying active job corpus data to `POST /ai/market-skills` and comparing market trends against the recruiter's own posted job requirements .
- Build `client/src/components/recruiter/MarketInsightsPanel.tsx` and integrate it into `client/src/pages/recruiter/Overview.tsx` .
-
- **Outcomes:**
- Recruiters can benchmark their job requirements against live market skill demand .
-

### Phase 4: Semantic Candidate-Job Matching & Course Recommendations

#### Commit 10 — `AI-06`: Semantic Candidate-Job Matching Engine with ChromaDB

- **Commit Message:** `feat(ai): implement semantic candidate-job matching with sentence-transformers and chromadb`
- **Responsibilities:**
- Create `api/services/matcher.py` that indexes job descriptions in ChromaDB (`job_descriptions` collection), embeds the candidate's skills/projects/experience via `sentence-transformers`, computes cosine similarity (`70%` weight), blends with canonical exact skill overlap (`30%` weight), and generates a concise match rationale .
- Expose `POST /ai/match-candidate` and `POST /ai/jobs/index` in `api/routers/matching.py` .
-
- **Outcomes:**
- Produces nuanced semantic match scores (e.g., matching `"Next.js / TypeScript"` candidates strongly to `"React Frontend"` roles) instead of brittle string checks .

#### Commit 11 — `REC-19`: Replace Fake Recruiter Match Scores with Semantic AI Matching

- **Commit Message:** `feat(recruiter): integrate semantic ai match scores and explanation badges for applicants`
- **Responsibilities:**
- Update `server/src/services/recruiter-applicant.service.ts` to call `POST /ai/match-candidate`, cache `{ semanticMatchScore, matchExplanation }` on the `Application` record (24h TTL), and fall back to deterministic overlap if offline .
- Build `client/src/components/recruiter/SemanticMatchBadge.tsx` and update `ApplicantMatchStats.tsx` to display the semantic score alongside matched/missing skills .
- **Outcomes:**
- Replaces synthetic bitwise jitter scores on the recruiter applicant view with real, cached semantic match scores .

#### Commit 12 — `AI-07` & `STU-10`: Semantic Course Recommendations & Gap-Closing UI

- **Commit Message:** `feat(ai,student): build vector course recommender and wire gap-closing suggestions`
- **Responsibilities:**
- Create `api/services/recommender.py` and `POST /ai/recommend-courses` in `api/routers/recommendations.py` combining ChromaDB course description similarity with missing-skill coverage while filtering out already-enrolled courses .
- Add `GET /api/student/recommendations` on Express and wire gap-closing course cards into `client/src/pages/students/InternshipDetail.tsx` .
- **Outcomes:**
- When viewing an internship with missing skills, students see ranked platform courses that directly close those gaps .

### Phase 5: AI Assessment Generation for Mentors

#### Commit 13 — `AI-08`: LangChain + Gemini MCQ Generator with Vector Deduplication

- **Commit Message:** `feat(ai): implement structured gemini mcq generator with chromadb deduplication`
- **Responsibilities:**
- Create `api/services/assessment_generator.py` using LangChain + Gemini structured output to generate `N` MCQs (`question`, `options[4]`, `correct_answer`, `explanation`) for a given skill and difficulty .
- Embed generated questions into ChromaDB's `question_bank` collection and filter out near-duplicates (`cosine_similarity > 0.88`) before returning .
- Expose `POST /ai/generate-assessment` in `api/routers/skills.py` .
-
- **Outcomes:**
- Generates unique, validated, schema-compliant multiple-choice assessments on demand .
-

#### Commit 14 — `MEN-09`: Mentor AI Question Generation & Approval Gate UI

- **Commit Message:** `feat(mentor): add ai assessment question generator with mentor review gate`
- **Responsibilities:**
- Add `POST /api/mentor/assessments/ai-generate` in `server/src/routes/mentor.routes.ts` proxying to `POST /ai/generate-assessment` .
- Build `client/src/components/mentor/AIQuestionReview.tsx` allowing mentors to generate draft questions, edit or reject individual items, and approve selected questions into their assessment bank (integrating cleanly with teammate's `MEN-08` assessment schema) .
- **Outcomes:**
- Mentors can author quizzes in seconds while retaining human-in-the-loop approval before students see any AI-generated questions .
-

### Phase 6: AI Mock Interview Engine & Evaluation

#### Commit 15 — `AI-09`: Stateful Mock Interview Session Engine (LangChain + Gemini)

- **Commit Message:** `feat(ai): implement stateful mock interview question generator with conversation memory`
- **Responsibilities:**
- Create `api/services/interview_engine.py` managing multi-turn interview sessions (`session_id`, target role, required skills, student profile, conversation history, round counter) using LangChain message history + Gemini .
- Expose `POST /ai/interview/start` and `POST /ai/interview/respond` in `api/routers/interview.py` to generate progressive, context-aware follow-up technical and behavioral questions .
-
- **Outcomes:**
- Simulates a realistic multi-round technical interview that adapts each question to the candidate's previous answers .

#### Commit 16 — `AI-10`: Structured Interview Rubric Evaluator

- **Commit Message:** `feat(ai): implement rubric-based interview response evaluator using structured gemini output`
- **Responsibilities:**
- Create `api/services/evaluator.py` using LangChain + Gemini structured output to grade candidate answers against expected topics and job context .
- Expose `POST /ai/interview/evaluate` returning `{ score: 0-10, feedback, strong_points, improvement_areas, suggested_answer_outline }` .
-
- **Outcomes:**
- Every student response receives consistent, structured scoring and actionable improvement feedback .

#### Commit 17 — `STU-20`: Node.js Interview Orchestrator & Student Mock Interview UI

- **Commit Message:** `feat(student): build mock interview chat interface and express session endpoints`
- **Responsibilities:**
- Create `server/src/controllers/student-interview.controller.ts` and `server/src/services/student-interview.service.ts` exposing `POST /api/student/interview/start`, `POST /api/student/interview/respond`, and `POST /api/student/interview/evaluate` .
- Build `client/src/pages/students/MockInterview.tsx`, `client/src/components/student/InterviewSessionChat.tsx`, and `client/src/services/mockInterview.service.ts` allowing students to pick a target internship or skill track, complete a 5-round interview, and view per-turn feedback .
- **Outcomes:**
- Students can practice full AI mock interviews directly inside the portal .
-

#### Commit 18 — `STU-21`: Interview Session Persistence & History Review Dashboard

- **Commit Message:** `feat(student): persist mock interview transcripts and build interview history view`
- **Responsibilities:**
- Create `server/src/models/interview-session.model.ts` storing `studentId`, `jobContext`, `questions[]`, `responses[]`, `evaluations[]`, `overallScore`, and `completedAt` .
- Save completed sessions in `student-interview.service.ts` and expose `GET /api/student/interview/history` .
- Build `client/src/pages/students/InterviewHistory.tsx` displaying past scores, strengths, and expandable Q&A feedback transcripts .
-
- **Outcomes:**
- Students can track their interview readiness progress across multiple practice sessions over time .
-

### Phase 7: Hardening, Rate Limiting & Automated Tests

#### Commit 19 — `AI-11`: Rate Limiting, Retry Resilience, & Automated AI Test Suite

- **Commit Message:** `test(ai): add rate limiting, gemini retry logic, and pytest/supertest verification`
- **Responsibilities:**
- Add per-user rate limiting (`10 req/min` on Gemini LLM routes) and exponential backoff retries in `api/middleware/rate_limiter.py` and `api/services/llm_client.py` .
- Add `pytest` unit tests in `api/tests/` (mocking Gemini responses) covering resume parsing, skill-gap scoring, semantic matching, assessment generation, and interview evaluation .
- Add Supertest integration tests in `server/src/test/ai-integration.test.ts` verifying both live proxy behavior and deterministic fallback responses when FastAPI is unreachable .
-
- **Outcomes:**
- Protects your Gemini API quota, satisfies the project's automated testing criteria, and guarantees graceful degradation during live demos .

---
