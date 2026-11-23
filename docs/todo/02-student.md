# Student Experience & Learning Roadmap — Major Project Implementation Plan

## 1. Requirement Traceability Matrix

| Official Requirement | Phase | Commit(s) | Current Status | Acceptance Criteria |
|---|---|---|---|---|
| AI-driven student skill profiling | Phase 2 | STU-03, STU-04, AI-02 | MISSING (parseResumeStub) | Resume upload returns real extracted skills |
| Skill-gap analysis (AI-powered) | Phase 2 | STU-10, AI-03 | PARTIALLY IMPLEMENTED | Student sees missing skills with severity scores |
| Personalized learning paths | Phase 1 ✅ → Enhanced Phase 2 | STU-10, AI-05 | IMPLEMENTED (static tasks) | AI-driven roadmap based on gap analysis |
| Course recommendations | Phase 2 | STU-10, AI-05 | PARTIALLY IMPLEMENTED | Gap-closing courses appear on internship detail |
| Assessments (persistent) | Phase 2 | STU-13, STU-14 | PARTIALLY IMPLEMENTED (no persistence) | Quiz scores saved to DB, skill badges awarded |
| Progress tracking | Phase 2 | STU-16, STU-17 | MISSING endpoint | Module completion updates enrollment progress |
| AI mock interview preparation | Phase 2 | STU-20, STU-21, AI-07, AI-08 | MISSING | Student can conduct full AI mock interview session |
| Interview evaluation | Phase 2 | STU-21, AI-08 | MISSING | AI returns structured feedback per response |

---

## 2. Executive Summary & Architectural Vision

This specification details the complete major-project implementation plan for the **Student Module** of **Career Navigator**.

During the minor-project phase, student workflows were established at a prototype level: basic authentication, profile management, static/scraped internship browsing, application submission to a Kanban tracker, and initial course browsing. However, critical user-experience gaps, mathematically inverted scoring formulas, unhandled CastErrors on non-Mongo listing IDs, and a lack of data persistence for assessments and course modules prevent the application from delivering a true career-readiness experience.

### Architectural Vision for the Major Project

The upgraded Student experience will serve as an **Intelligent Career Accelerator** by:

1. **Closing the Intelligence Gap:** Replacing stubbed resume parsers (`parseResumeStub`) with a deterministic PDF/DOCX text-extraction and skill-tagging pipeline.
2. **Correcting Matching Mathematics:** Eliminating inverted skill-matching math in `RecommendedInternships.tsx` and unifying match scoring across the platform.
3. **Persisting the Learning Journey:** Transforming the ephemeral quiz console into a persistent assessment engine with verifiable skill badges and tracking module completion for enrolled courses.
4. **Providing Actionable Analytics:** Equipping students with a transparent application pipeline, interview calendar reminders, and automated skill-gap course suggestions.

---

## 3. Step 1: Existing Functionality Audit

| Feature | Status | Frontend Files | Backend Files | Models | Existing APIs | Limitations & Identified Bugs |
| --- | --- | --- | --- | --- | --- | --- |
| **Student Dashboard** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/DashboardHome.tsx`, `components/student/ProfileSummaryCard.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-dashboard.service.ts` | `User`, `Application`, `Job` | `GET /api/student/dashboard` | Stat card metrics are basic counts; trend indicators are hardcoded strings; no interview calendar integration. |
| **Profile Management** | `IMPLEMENTED` | `client/src/pages/students/ProfilePage.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-profile.service.ts` | `User` | `GET /api/student/profile`, `PATCH /api/student/profile` | Updates single `User` document. Lacks profile completeness verification and field-level validation feedback. |
| **Skills & Resume Management** | `BROKEN` | `client/src/pages/students/ResumePage.tsx`, `components/ResumeUpload.tsx` | `server/src/config/upload.config.ts`, `services/student-profile.service.ts` | `User` | `POST /api/student/resume`, `POST /api/student/resume/parse` | **Critical Bug:** Resumes upload to ephemeral local disk (`uploads/resumes/`). `parseResumeStub` returns empty arrays with note `"Structured parsing not implemented"`. |
| **Internship Search & Discovery** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/SearchInternships.tsx`, `components/InternshipCard.tsx` | `server/src/services/internship-scraper.service.ts`, `services/student-internship.service.ts` | `Job` | `GET /api/student/jobs`, `GET /api/internships` | Executes 12 synchronous HTTP requests to Internshala per search query without caching; no faceted filters for stipend, duration, or work type. |
| **Recommended Internships** | `BROKEN` | `client/src/pages/students/RecommendedInternships.tsx` | `server/src/services/match.service.ts`, `utils/match-score.utils.ts` | `User`, `Job` | `GET /api/student/jobs/recommended` | **Mathematical Flaw:** `computeMatchScore` divides by `profileSkills.length`. Students with more skills receive lower scores; substring matching produces false positives (e.g. `"c"` matches `"cloud"`). |
| **Internship Detail** | `BROKEN` | `client/src/pages/students/InternshipDetail.tsx` | `server/src/controllers/match.controller.ts`, `controllers/student-portal.controller.ts` | `Job`, `User` | `GET /api/student/jobs/:jobId`, `GET /api/match/:studentId/:internshipId` | **Crash Bug:** Clicking a scraped job triggers `getMatch()` with a non-ObjectId string, throwing an unhandled Mongoose `CastError` (500 error) in backend. |
| **Application Submission** | `IMPLEMENTED` | `client/src/pages/students/InternshipDetail.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-application.service.ts` | `Application`, `Job`, `User` | `POST /api/student/jobs/:jobId/apply` | Prevents duplicate applications and sends notification to recruiter. Lacks cover letter or resume attachment customization. |
| **Application Tracking** | `IMPLEMENTED` | `client/src/pages/students/Applications.tsx`, `components/KanbanBoard.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-application.service.ts` | `Application`, `Job` | `GET /api/student/applications` | Kanban board displays live statuses (`Applied`, `Screening`, `Interview`, `Offer`, `Rejected`). Lacks application withdrawal and detailed stage notes. |
| **Assessments (OA Console)** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/SkillEvaluation.tsx`, `components/student/QuizQuestion.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-content.service.ts` | None | `GET /api/student/content/quiz` | **Persistence Gap:** Assessment runs in client memory with timed auto-submit, but `submitEvaluation()` never sends score to backend. Zero test results saved; no verified skills generated. |
| **Skill-Gap Analysis** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/InternshipDetail.tsx` | `server/src/services/match.service.ts#findMissingSkills` | `Job`, `Course` | `GET /api/suggestions/:studentId/:internshipId` | Service calculates missing skills, but endpoint is unauthenticated, lacks input validation, and fails on scraped job IDs. |
| **Learning Roadmaps** | `IMPLEMENTED` | `client/src/pages/students/SkillRoadmap.tsx`, `components/student/RoadmapTaskItem.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/student-content.service.ts` | `User` | `GET /api/student/content/roadmap`, `PATCH /api/student/content/roadmap/tasks/:taskId` | Tasks and category completion persist on `User.roadmapTasks`. However, task bank is static and unlinked to real course modules. |
| **Course Catalog & Enrollment** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/CourseCatalog.tsx`, `CourseDetail.tsx`, `MyEnrollments.tsx` | `server/src/controllers/student-course.controller.ts`, `services/student-course.service.ts` | `Course`, `Enrollment` | `GET /api/student/catalog/courses`, `POST /api/student/catalog/courses/:id/enroll` | Students can enroll and unenroll. **Critical Gap:** No route exists to mark course modules as completed or view module video/PDF content; progress is perpetually 0%. |
| **Peer Networking & Directory** | `IMPLEMENTED` | `client/src/pages/students/DashboardStudents.tsx`, `Students.tsx`, `PublicStudentProfile.tsx` | `server/src/controllers/public-students.controller.ts`, `controllers/connection.controller.ts` | `User`, `Connection` | `GET /api/students`, `POST /api/connections/friends/request` | Public directory and two-way friend request system functional. Lacks connection activity feed and direct messaging. |
| **In-App Notifications** | `PARTIALLY IMPLEMENTED` | `client/src/pages/students/NotificationsPage.tsx`, `components/NotificationBell.tsx` | `server/src/controllers/student-portal.controller.ts`, `services/notification.service.ts` | `Notification` | `GET /api/student/notifications`, `PATCH /api/student/notifications/:id/read` | Notifications trigger on application status changes. Lacks pagination controls and filter by unread status. |

---

## 4. Step 2: Major Project Enhancements

### A. Student Profile and Resume Intelligence

- **Deterministic Text Extraction:** Integrate `pdf-parse` and `mammoth` on the server to extract raw text from PDF and DOCX uploads without external paid APIs.
- **Skill & Entity Extractor:** Match extracted resume text against a normalized taxonomy of 300+ technical skills, frameworks, and tools.
- **Profile Completeness Engine:** Replace naive field counters with weighted category scoring (Core Info: 20%, Verified Skills: 30%, Experience: 20%, Education: 15%, Projects/Links: 15%).
- **Resume-Profile Sync:** Give students a one-click action to sync newly parsed skills into their public profile.

### B. Intelligent Internship Discovery

- **Faceted Search Filters:** Filter by work type (Remote, Hybrid, On-site), stipend range, duration (weeks/months), and verified skill fit.
- **Unified Skill-Matching Engine:** Replace the broken substring/inverted match with a standardized Jaccard index + required-skills coverage formula.
- **Match Explanations:** Display matched skills in green, partial matches in amber, and missing critical requirements in red.
- **Saved Internships (Bookmarks):** Allow students to bookmark listings for later review with deadline alerts.

### C. Application Management

- **Full Application Lifecycle:** Support student-initiated application withdrawal for pending reviews.
- **Application History & Timeline:** Detailed audit log showing exact timestamps for submission, recruiter review, screening, and interview scheduling.
- **Interview Hub:** Centralized dashboard view for upcoming recruiter interviews with meeting links and calendar export (.ics).

### D. Skill Development & Course Learning

- **Persistent Assessment Console:** Store test attempts in a new `AssessmentResult` collection, including score, attempted questions, time taken, and percentile rank.
- **Verified Skill Badges:** Award verifiable badges on the student profile upon scoring >= 75% on a topic assessment.
- **Interactive Course Learning Player:** Implement module content viewing (video playback, PDF viewer) and an endpoint to toggle module completion and recalculate enrollment progress.
- **Dynamic Skill-Gap Filling:** Suggest published platform courses tailored specifically to skills missing from internships the student applied for or bookmarked.

### E. AI-Powered Capabilities (Balanced & Pragmatic)

- **Deterministic vs. LLM Boundary:**
  - *Deterministic (Rule-Based & Regex):* PDF text parsing, skill dictionary lookup, Jaccard matching, and course suggestions. Faster, zero cost, completely reliable.
  - *LLM / ML Approach (Optional/Enhancement):* Resume bullet-point optimization suggestions (ATS resume feedback) and natural-language cover letter generation using the Google Gemini API (`@google/genai`).

---

## 5. Implementation Phases & Commit Specifications

```mermaid
flowchart LR
    P1[Phase 1: Stabilization & Bug Fixes] --> P2[Phase 2: Resume Intelligence]
    P2 --> P3[Phase 3: Search & Bookmarks]
    P3 --> P4[Phase 4: Standardized Matching]
    P4 --> P5[Phase 5: Application Lifecycle]
    P5 --> P6[Phase 6: Assessments & Badges]
    P6 --> P7[Phase 7: Course Learning Player]
    P7 --> P8[Phase 8: Student Networking]
    P8 --> P9[Phase 9: AI Mock Interview Module]
```

---

### Phase 1: Stabilization & Defect Remediation of Existing Student Flows

**Objective:** Fix high-priority bugs causing runtime 500 errors and inverted match calculations.  
**Current state:** Scraped jobs crash `InternshipDetail.tsx`; `RecommendedInternships.tsx` uses inverted division; no bookmarking exists.  
**Target state:** Crash-free job detail navigation across DB and scraped jobs; mathematically sound recommendations.  
**Dependencies:** `FOUND-04` (ObjectId validation), `FOUND-06` (cloud storage).

#### Commit STU-01: Fix Inverted Skill-Match Formula in Recommended Internships

- **Suggested commit message:** `fix(student): correct match score formula and eliminate substring false positives`
- **Responsibilities:**
  - Fix `computeMatchScore` in `client/src/pages/students/RecommendedInternships.tsx#L12-L26`.
  - Replace `profileSkills.length` divisor with `job.skills.length`.
  - Replace loose substring `.includes()` with exact word-boundary token matching.
  - Set a minimum threshold (e.g., jobs must have at least 1 matching skill).
- **Files/Modules Affected:**
  - `client/src/pages/students/RecommendedInternships.tsx`
  - `client/src/lib/skill-overlap.ts`
- **Expected outcomes:**
  - Students with rich profiles are no longer penalized with lower percentage scores.
  - Common single-letter skills like "C" or "R" no longer trigger false positives on words like "Cloud" or "React".
- **Acceptance criteria:**
  - A job requiring `[React, Node.js]` matched against a student with `[React, Node.js, Python, Java]` scores 100%, not 50%.
- **Tests:**
  - Unit test in `client/src/test/skill-overlap.test.ts` verifying exact matching and correct divisor behavior.

#### Commit STU-02: Fix Scraped Listing CastError in Internship Detail

- **Suggested commit message:** `fix(student): handle non-objectid identifiers gracefully on internship detail routes`
- **Responsibilities:**
  - Prevent Mongoose `CastError` when `InternshipDetail.tsx` invokes `getMatch(studentId, jobId)` with a scraped job slug (e.g., `"fallback-frontend-intern"`).
  - Update `server/src/controllers/match.controller.ts` to validate ObjectIDs before querying MongoDB.
  - Return deterministic match calculations directly from in-memory job skills if the job is not in the database.
- **Files/Modules Affected:**
  - `server/src/controllers/match.controller.ts`
  - `client/src/pages/students/InternshipDetail.tsx`
- **Expected outcomes:**
  - Clicking any scraped or fallback internship opens the detail view cleanly without 500 API errors in the console.
- **Acceptance criteria:**
  - Visiting `/internships/fallback-frontend-intern` loads the detail page and computes match score without throwing `CastError`.
- **Tests:**
  - Integration test for `GET /api/match/:studentId/:internshipId` with non-hex string asserting clean 400 or in-memory fallback.

---

### Phase 2: Student Profile & Resume Intelligence

**Objective:** Implement real document text extraction and automated skill tagging to replace the stub parser.  
**Current state:** `parseResumeStub` returns empty arrays; resume text is never read.  
**Target state:** PDF and DOCX resumes are parsed on upload, skills and education extracted, and presented to the student for confirmation.  
**Dependencies:** Phase 1, `FOUND-06` (cloud storage).

#### Commit STU-03: Backend Resume Text Extraction Engine

- **Suggested commit message:** `feat(student): add pdf and docx resume text extraction and skill tagging pipeline`
- **Responsibilities:**
  - Install and configure `pdf-parse` and `mammoth` on the backend.
  - Build `server/src/services/resume-parser.service.ts` to extract plain text from file buffers.
  - Implement regex and taxonomy dictionary matching against 300+ standard engineering skills.
  - Extract candidate contact information (phone, email, links to GitHub/LinkedIn).
- **Files/Modules Affected:**
  - `server/package.json`
  - `server/src/services/resume-parser.service.ts` (new)
  - `server/src/services/student-profile.service.ts`
  - `server/src/controllers/student-portal.controller.ts`
- **Expected outcomes:**
  - Uploading a resume returns real extracted text, detected skills, detected degree, and social profile links.
- **Acceptance criteria:**
  - A sample PDF resume containing "React, Docker, PostgreSQL" returns `{ skills: ["React", "Docker", "PostgreSQL"] }` in `parsedResume`.
- **Tests:**
  - Unit test in `server/src/test/resume-parser.test.ts` asserting extraction accuracy against mock PDF and DOCX buffers.

#### Commit STU-04: Student Resume Review & Profile Sync UI

- **Suggested commit message:** `feat(student): build resume extraction review dialog and skill auto-sync UI`
- **Responsibilities:**
  - Update `client/src/pages/students/ResumePage.tsx` to render structured extraction cards.
  - Display extracted skills, education history, and projects with individual "Accept" / "Reject" chips.
  - Provide a "Sync with Profile" button that updates `User.studentSkills` and `codingProfiles` with one click.
- **Files/Modules Affected:**
  - `client/src/pages/students/ResumePage.tsx`
  - `client/src/components/ResumeUpload.tsx`
  - `client/src/services/studentProfile.service.ts`
- **Expected outcomes:**
  - Students review extracted resume data immediately after upload and selectively add skills to their profile.
- **Acceptance criteria:**
  - Clicking "Sync Skills" adds detected skills to the student's profile without duplicate entries.
- **Tests:**
  - Component test for `ResumePage` verifying skill chip toggling and service dispatch.

#### Commit STU-05: Weighted Profile Completeness & Improvement Recommendations

- **Suggested commit message:** `feat(student): implement weighted profile completeness scoring and actionable tips`
- **Responsibilities:**
  - Refactor `recomputeProfileCompletion` in `server/src/services/student-profile.service.ts` into a weighted scoring model.
  - Return missing profile areas (e.g., "Add GitHub profile (+10%)", "Upload resume (+20%)", "Verify 3 skills via quiz (+15%)").
  - Update `ProfileCompletion.tsx` and `ProfileSummaryCard.tsx` on the client to render actionable next-step buttons.
- **Files/Modules Affected:**
  - `server/src/services/student-profile.service.ts`
  - `client/src/components/student/ProfileCompletion.tsx`
  - `client/src/components/student/ProfileSummaryCard.tsx`
- **Expected outcomes:**
  - Students understand exactly how their profile score is calculated and how to reach 100%.
- **Acceptance criteria:**
  - Adding a resume increases score by the defined weight; progress bar updates dynamically.
- **Tests:**
  - Unit test for `recomputeProfileCompletion` validating score calculation across various profile states.

---

### Phase 3: Internship Discovery, Search & Bookmarks

**Objective:** Provide faceted filtering, saved internship bookmarks, and reliable search.  
**Current state:** Search is limited to keyword input; scraping blocks request threads; bookmarks do not exist.  
**Target state:** Instantaneous search with stipend/type filters, saved internships list, and deadline tracking.  
**Dependencies:** Phase 1, `FOUND-08` (database indexes).

#### Commit STU-06: Saved Internships (Bookmarks) Data Model & API

- **Suggested commit message:** `feat(student): add saved internships collection and bookmarking api`
- **Responsibilities:**
  - Create `server/src/models/saved-job.model.ts` linking `studentId` to `jobId` (or external scraped job identifier) with compound unique index.
  - Add endpoints: `POST /api/student/jobs/:jobId/save`, `DELETE /api/student/jobs/:jobId/save`, `GET /api/student/jobs/saved`.
  - Return saved state flag in `GET /api/student/jobs`.
- **Files/Modules Affected:**
  - `server/src/models/saved-job.model.ts` (new)
  - `server/src/controllers/student-portal.controller.ts`
  - `server/src/routes/student.routes.ts`
  - `server/src/services/student-internship.service.ts`
- **Expected outcomes:**
  - Students can bookmark opportunities for later application without losing them in the feed.
- **Acceptance criteria:**
  - Bookmarking a listing persists across page refreshes; unbookmarking deletes the record.
- **Tests:**
  - Integration tests for save, unsave, and duplicate bookmark prevention (`409 Conflict`).

#### Commit STU-07: Faceted Search & Filtering UI in Student Search

- **Suggested commit message:** `feat(student): add faceted filters for work type, stipend, and duration to job search`
- **Responsibilities:**
  - Upgrade `client/src/pages/students/SearchInternships.tsx` with filter controls:
    - Work Type: Remote, Hybrid, On-site.
    - Duration: 1-3 months, 3-6 months, 6+ months.
    - Min Stipend threshold.
    - Bookmark toggle button on every `InternshipCard.tsx`.
  - Pass filter parameters to `studentPortalService.getJobs()`.
- **Files/Modules Affected:**
  - `client/src/pages/students/SearchInternships.tsx`
  - `client/src/components/InternshipCard.tsx`
  - `client/src/services/studentPortal.service.ts`
- **Expected outcomes:**
  - Students narrow down hundreds of opportunities to those matching their specific availability and preferences.
- **Acceptance criteria:**
  - Selecting "Remote" displays only Remote listings; clearing filter restores all listings.
- **Tests:**
  - Component test for `SearchInternships` verifying filter state changes trigger API refetch with query params.

#### Commit STU-08: Saved Internships Dashboard Tab

- **Suggested commit message:** `feat(student): create saved internships view with application deadline alerts`
- **Responsibilities:**
  - Create `client/src/pages/students/SavedInternships.tsx`.
  - Mount route `/student/saved` in `StudentDashboard.tsx` and add to student sidebar navigation.
  - Display cards with direct "Apply Now" and "Remove Bookmark" actions.
- **Files/Modules Affected:**
  - `client/src/pages/students/SavedInternships.tsx` (new)
  - `client/src/pages/students/StudentDashboard.tsx`
  - `client/src/constants/student.sidebar.tsx`
- **Expected outcomes:**
  - Dedicated screen allowing students to manage their shortlist of target internships.
- **Acceptance criteria:**
  - Navigating to `/student/saved` displays all bookmarked listings.
- **Tests:**
  - Component test verifying empty state rendering and card rendering on data load.

---

### Phase 4: Standardized Skill-Matching & Course Gap Recommendations

**Objective:** Unify skill-matching calculations into a single standardized service and drive intelligent course recommendations.  
**Current state:** Three divergent algorithms; dead `matchService.ts`; course recommendations disconnected from student gaps.  
**Target state:** Single robust matching algorithm across all pages; missing skills dynamically trigger relevant platform courses.  
**Dependencies:** Phase 1, `FOUND-03` (secured match routes).

#### Commit STU-09: Unified Matching Engine with Semantic Alias Normalization

- **Suggested commit message:** `feat(match): implement unified skill matching engine with taxonomy alias dictionary`
- **Responsibilities:**
  - Standardize `server/src/services/match.service.ts` and `server/src/utils/match-score.utils.ts`.
  - Implement skill alias normalization (e.g. `"react.js"`, `"reactjs"`, and `"react"` map to canonical `"React"`).
  - Calculate:
    - `matchedSkills`: intersection of student skills and required skills.
    - `missingSkills`: required skills absent from student profile.
    - `score`: `Math.round((matchedSkills.length / requiredSkills.length) * 100)`.
  - Return explainable breakdown `{ score, matchedSkills, missingSkills, coverageRatio }`.
- **Files/Modules Affected:**
  - `server/src/services/match.service.ts`
  - `server/src/utils/match-score.utils.ts`
  - `server/src/controllers/match.controller.ts`
- **Expected outcomes:**
  - Identical, accurate match percentage reported on job cards, detail views, and recruiter candidate tables.
- **Acceptance criteria:**
  - A student with "React.js" correctly matches a job requiring "React".
- **Tests:**
  - Unit tests asserting scoring accuracy with aliases, missing skills, and zero-match edge cases.

#### Commit STU-10: Gap-Closing Course Recommendations on Internship Detail

- **Suggested commit message:** `feat(student): render gap-closing course suggestions on internship detail page`
- **Responsibilities:**
  - Update `InternshipDetail.tsx` to prominently display the "Skill Gap Analysis" section.
  - For each missing skill, query published courses tagged with that skill.
  - Render compact course cards with direct "Enroll to Bridge Skill Gap" buttons.
- **Files/Modules Affected:**
  - `client/src/pages/students/InternshipDetail.tsx`
  - `client/src/services/studentCourses.service.ts`
- **Expected outcomes:**
  - Direct feedback loop: student identifies why they are a 60% match and can immediately enroll in a course to reach 100%.
- **Acceptance criteria:**
  - If a student lacks "Docker" for a DevOps internship, published Docker courses are shown in the gap recommendations section.
- **Tests:**
  - Component test asserting recommendation card displays when `missingSkills.length > 0`.

---

### Phase 5: Application Lifecycle & Student Pipeline Analytics

**Objective:** Complete the application lifecycle with history tracking, withdrawal, and pipeline analytics.  
**Current state:** Basic Kanban board; no application details modal, history, or withdrawal options.  
**Target state:** Full application lifecycle management with detailed stage history and timeline.  
**Dependencies:** Phase 1, `FOUND-09` (atomic transactions).

#### Commit STU-11: Application Withdrawal & Timeline Audit Log

- **Suggested commit message:** `feat(student): add application withdrawal endpoint and stage timeline tracking`
- **Responsibilities:**
  - Add `timeline` array to `Application` schema: `[{ status: string, changedAt: Date, note: string }]`.
  - Add backend route: `POST /api/student/applications/:applicationId/withdraw`.
  - If application is in `Applied` status, allow student to withdraw (sets status to `Withdrawn`).
  - Update recruiter notification on withdrawal.
- **Files/Modules Affected:**
  - `server/src/models/application.model.ts`
  - `server/src/controllers/student-portal.controller.ts`
  - `server/src/services/student-application.service.ts`
  - `server/src/routes/student.routes.ts`
- **Expected outcomes:**
  - Students can retract accidental applications and view their application's historical progression.
- **Acceptance criteria:**
  - Withdrawing an applied internship updates its status and removes it from the recruiter's pending queue.
- **Tests:**
  - Integration test for application withdrawal asserting status transition and authorization.

#### Commit STU-12: Interactive Application Detail Modal & Timeline UI

- **Suggested commit message:** `feat(student): build application detail dialog with stage timeline and notes`
- **Responsibilities:**
  - In `client/src/pages/students/Applications.tsx`, make Kanban cards clickable to open an `ApplicationDetailDialog`.
  - Render a vertical stepper showing progression (`Applied` -> `Screening` -> `Interview` -> `Offer`).
  - Display recruiter company contact details and interview scheduling information when available.
  - Include "Withdraw Application" button with confirmation prompt.
- **Files/Modules Affected:**
  - `client/src/pages/students/Applications.tsx`
  - `client/src/components/student/ApplicationDetailDialog.tsx` (new)
  - `client/src/services/studentProfile.service.ts`
- **Expected outcomes:**
  - Transparent, professional tracking experience for all job applications.
- **Acceptance criteria:**
  - Clicking an application card displays the timeline with exact dates for each stage.
- **Tests:**
  - Component test for `ApplicationDetailDialog` verifying withdrawal dispatch and timeline rendering.

---

### Phase 6: Skill Assessments, Persistent OA Console & Progress Tracking

**Objective:** Turn the ephemeral quiz console into a persistent assessment engine with verifiable badges.  
**Current state:** Quizzes run in memory; scores are never saved to the database.  
**Target state:** Assessment attempts are stored in MongoDB; students receive verified skill badges for high scores.  
**Dependencies:** Phase 2, `FOUND-04` (parameter validation).

#### Commit STU-13: Database-Backed Assessment Submission Engine

- **Suggested commit message:** `feat(assessment): implement assessment result persistence and scoring engine`
- **Responsibilities:**
  - Create `server/src/models/assessment-result.model.ts`:
    - Fields: `studentId`, `topic`, `score`, `totalQuestions`, `correctCount`, `answers`, `timeSpentSeconds`, `passed`, `createdAt`.
  - Add route `POST /api/student/content/quiz/submit`:
    - Validates submitted answers against answer key on server.
    - Computes verified score.
    - Saves `AssessmentResult` record.
    - If score >= 75%, automatically adds the topic to `User.studentSkills` if not already present.
- **Files/Modules Affected:**
  - `server/src/models/assessment-result.model.ts` (new)
  - `server/src/controllers/student-portal.controller.ts`
  - `server/src/services/student-content.service.ts`
  - `server/src/routes/student.routes.ts`
- **Expected outcomes:**
  - Every assessment attempt is securely recorded on the backend and tamper-proof.
- **Acceptance criteria:**
  - Submitting quiz answers records the attempt in MongoDB and returns `{ score, passed, resultId }`.
- **Tests:**
  - Integration test for quiz submission asserting score calculation and database insertion.

#### Commit STU-14: Assessment Console Persistence Wiring & Results Review UI

- **Suggested commit message:** `feat(student): wire assessment submission to backend and build attempt history review`
- **Responsibilities:**
  - Update `client/src/pages/students/SkillEvaluation.tsx` to submit student answers via `POST /api/student/content/quiz/submit`.
  - Build `AssessmentHistory.tsx` tab showing past test attempts, scores, and dates.
  - Display congratulations badge modal when passing score (>= 75%) is achieved.
- **Files/Modules Affected:**
  - `client/src/pages/students/SkillEvaluation.tsx`
  - `client/src/components/student/QuizResult.tsx`
  - `client/src/services/studentPortal.service.ts`
- **Expected outcomes:**
  - Students see immediate verification of their skills and can review their historical performance over time.
- **Acceptance criteria:**
  - Completing the evaluation displays verified score from server and saves result to history.
- **Tests:**
  - Component test for `SkillEvaluation` asserting submit button triggers API mutation.

#### Commit STU-15: Verified Skill Badges on Student Profile

- **Suggested commit message:** `feat(student): display verified skill badges on student profile and directory cards`
- **Responsibilities:**
  - Update `User` model to track `verifiedSkills: string[]`.
  - When assessment is passed, push skill to `verifiedSkills`.
  - Render a checkmark badge (e.g. `React ✔ Verified`) on `ProfilePage.tsx`, `StudentCard.tsx`, and `PublicStudentProfile.tsx`.
- **Files/Modules Affected:**
  - `server/src/models/user.model.ts`
  - `client/src/components/SkillTag.tsx`
  - `client/src/pages/students/ProfilePage.tsx`
  - `client/src/pages/students/PublicStudentProfile.tsx`
- **Expected outcomes:**
  - Recruiters and peers can distinguish between self-reported skills and assessment-verified competencies.
- **Acceptance criteria:**
  - Passing a Python quiz displays a "Verified" badge next to Python on the student's public profile.
- **Tests:**
  - Component test for `SkillTag` verifying verified badge icon renders when `isVerified: true`.

---

### Phase 7: Interactive Course Learning Experience & Module Progression

**Objective:** Enable students to complete course modules, track real progress, and view learning materials.  
**Current state:** Modules are static text lists; progress is stuck at 0%; module content cannot be viewed.  
**Target state:** Students can open video/PDF content, check off modules, and track progress to 100%.  
**Dependencies:** Phase 1, `FOUND-06` (cloud storage).

#### Commit STU-16: Module Completion & Progress Calculation API

- **Suggested commit message:** `feat(course): implement module completion endpoint and auto-progress calculation`
- **Responsibilities:**
  - Add route `POST /api/student/catalog/courses/:courseId/modules/:moduleId/complete`.
  - Find active `Enrollment` for current student.
  - Mark `moduleProgress` entry as completed (`completed: true, completedAt: new Date()`).
  - Recalculate `progress = Math.round((completedModules / totalModules) * 100)`.
  - If progress reaches 100%, set `status = "completed"` and set `completedAt`.
- **Files/Modules Affected:**
  - `server/src/controllers/student-course.controller.ts`
  - `server/src/services/student-course.service.ts`
  - `server/src/routes/student.routes.ts`
- **Expected outcomes:**
  - Students make verifiable progress through enrolled courses.
- **Acceptance criteria:**
  - Completing 2 of 4 modules updates enrollment progress to 50% in database.
- **Tests:**
  - Integration test verifying module completion and 100% completion status transition.

#### Commit STU-17: Interactive Course Content Player & Module Checklist UI

- **Suggested commit message:** `feat(student): build course content viewer and interactive module completion UI`
- **Responsibilities:**
  - Upgrade `client/src/pages/students/CourseDetail.tsx`:
    - Render interactive accordion of modules.
    - If module has `video`, embed HTML5 / Cloudinary video player.
    - If module has `pdf`, render embedded document reader or secure download button.
    - Checkbox next to each module allowing student to toggle "Mark as Complete".
  - Update `MyEnrollments.tsx` to reflect live progress percentages.
- **Files/Modules Affected:**
  - `client/src/pages/students/CourseDetail.tsx`
  - `client/src/components/student/CourseModuleViewer.tsx` (new)
  - `client/src/services/studentCourses.service.ts`
- **Expected outcomes:**
  - Students can actually learn within the portal rather than just viewing course metadata.
- **Acceptance criteria:**
  - Checking a module checkbox updates the progress bar instantly and persists across page reloads.
- **Tests:**
  - Component test for `CourseDetail` asserting module checkbox triggers completion API.

---

### Phase 8: Student Networking, Peer Connections & Engagement

**Objective:** Complete peer networking, connection requests, and interactive notification management.  
**Current state:** Student directory exists; connection status is basic; notifications cannot be filtered.  
**Target state:** Fully interactive peer networking and actionable student notification center.  
**Dependencies:** Phase 1, `FOUND-11` (notification drawer).

#### Commit STU-18: Peer Connection Request Workflow & Friends Tab

- **Suggested commit message:** `feat(student): build pending friend requests manager and connection status filters`
- **Responsibilities:**
  - In `client/src/pages/students/DashboardStudents.tsx`, enhance connection actions:
    - Dedicated "Pending Requests" badge and drawer.
    - "Accept" and "Decline" actions for incoming friend requests.
    - Filter directory by "All Students", "My Friends", or "Pending".
- **Files/Modules Affected:**
  - `client/src/pages/students/DashboardStudents.tsx`
  - `client/src/services/connection.service.ts`
- **Expected outcomes:**
  - Students can grow their professional peer network and collaborate with classmates.
- **Acceptance criteria:**
  - Accepting a pending friend request changes connection status to "Friends" on both student profiles.
- **Tests:**
  - Integration test for connection accept/decline flows.

#### Commit STU-19: Student Notifications Center Upgrade

- **Suggested commit message:** `feat(student): add filter tabs, pagination, and mark-all-read to notifications page`
- **Responsibilities:**
  - Refactor `client/src/pages/students/NotificationsPage.tsx`:
    - Filter tabs: All, Application Updates, Sessions & Mentoring, System.
    - "Mark all as read" button.
    - Pagination controls (15 per page).
    - Deep links: clicking an application notification routes directly to `/student/applications`.
- **Files/Modules Affected:**
  - `client/src/pages/students/NotificationsPage.tsx`
  - `client/src/components/student/NotificationItem.tsx`
  - `client/src/services/notifications.service.ts`
- **Expected outcomes:**
  - Clean, organized notification hub preventing students from missing critical interview and application alerts.
- **Acceptance criteria:**
  - Clicking "Mark all as read" marks all notifications read in UI and dispatches API call.
- **Tests:**
  - Component test for `NotificationsPage` asserting filter tab changes.

---

### Phase 9: AI-Powered Mock Interview Module

**Objective:** Equip students with an AI-driven mock interview experience tied to real job contexts, with full session persistence and dashboard-level skill-gap awareness.  
**Current state:** No mock interview feature exists; skill-gap widget is absent from the dashboard.  
**Target state:** Students can conduct full AI mock interview sessions, review past sessions, and see their top skill gaps directly on the dashboard.  
**Dependencies:** `AI-07`, `AI-08`, `AI-03`, `AI-09`, `FOUND-06`.

#### Commit STU-20: Mock Interview Student UI & Session Management

- **Commit ID:** `STU-20`
- **Message:** `feat(student): build mock interview module with job-context selection and ai session ui`
- **Priority:** P0
- **Responsibilities:**
  - Create `client/src/pages/students/MockInterview.tsx`
  - Student selects a target job or skill domain to interview for
  - Student starts an AI interview session via `POST /api/student/interview/start`
  - Display AI-generated question in a clean chat-style interface
  - Student types response and submits; response sent to `POST /api/student/interview/respond`
  - Session ends after configured number of rounds (default: 5 questions)
  - Display session summary at the end (overall score, strengths, areas to improve)
- **Files:**
  - `client/src/pages/students/MockInterview.tsx` (new)
  - `client/src/components/student/InterviewSessionChat.tsx` (new)
  - `client/src/services/mockInterview.service.ts` (new)
  - `server/src/routes/student.routes.ts` (add interview routes)
  - `server/src/controllers/student-interview.controller.ts` (new)
  - `server/src/services/student-interview.service.ts` (new, calls AI service)
- **Dependencies:** `AI-07`, `FOUND-06`
- **Expected outcomes:** Students practice realistic job interviews powered by LLM
- **Acceptance Criteria:** Starting a "Full Stack Developer" interview presents contextual questions; session summary appears after 5 rounds
- **Tests:** Component test for session chat; integration test for interview start/respond cycle

#### Commit STU-21: Interview Result Persistence & History Review

- **Commit ID:** `STU-21`
- **Message:** `feat(student): persist interview session results and build interview history dashboard`
- **Priority:** P0
- **Responsibilities:**
  - Create `server/src/models/interview-session.model.ts`:
    - Fields: `studentId`, `jobContext`, `questions[]`, `responses[]`, `evaluations[]`, `overallScore`, `completedAt`
  - After each AI evaluation response, store to `InterviewSession` document
  - Create `client/src/pages/students/InterviewHistory.tsx` listing past sessions
  - Each session card shows: date, job context, overall score, quick tips
  - Allow re-attempt or sharing session summary
- **Files:**
  - `server/src/models/interview-session.model.ts` (new)
  - `server/src/services/student-interview.service.ts`
  - `client/src/pages/students/InterviewHistory.tsx` (new)
- **Dependencies:** `STU-20`, `AI-08`
- **Acceptance Criteria:** Completing an interview saves all Q&A and scores; `/student/interview-history` lists past sessions with scores
- **Tests:** Integration test for session persistence; component test for history list

#### Commit STU-22: AI Skill-Gap Dashboard Widget

- **Commit ID:** `STU-22`
- **Message:** `feat(student): add ai-powered skill-gap analysis widget to student dashboard`
- **Priority:** P0
- **Responsibilities:**
  - Add `SkillGapWidget` component to `DashboardHome.tsx`
  - On load, call `GET /api/student/skill-gap` (which calls AI-03 internally)
  - Display: Top 3 missing critical skills, market demand scores, direct "Take Course" action buttons
  - Add "Full Analysis" link to detailed skill-gap page
  - Cache results for 24 hours (avoid repeated AI calls)
- **Files:**
  - `client/src/components/student/SkillGapWidget.tsx` (new)
  - `client/src/pages/students/DashboardHome.tsx`
  - `client/src/services/skillGap.service.ts` (new)
  - `server/src/routes/student.routes.ts`
  - `server/src/controllers/student-portal.controller.ts`
- **Dependencies:** `AI-03`, `AI-09`
- **Acceptance Criteria:** Dashboard shows top skill gaps with market demand scores and actionable course links
- **Tests:** Component test for SkillGapWidget; API integration test

---

## 6. Engineering Standards & Quality Checklist

Every student module implementation must adhere to these standards:

1. **Type Safety:** All responses must use the shared `ApiResponse<T>` envelope from `FOUND-01`. No `any` types in student controllers or services.
2. **Component Modularity:** Complex pages must be divided into subcomponents under `client/src/components/student/` (e.g. `ApplicationDetailDialog`, `CourseModuleViewer`, `QuizQuestion`).
3. **Optimistic UI & Cache Invalidation:** Use TanStack Query mutations to invalidate `['student', 'applications']`, `['student', 'profile']`, and `['student', 'enrollments']` upon updates.
4. **Resilient Error Handling:** Always display accessible error alerts or toast notifications on failure. Never swallow errors silently in `catch` blocks.
5. **Accessibility (a11y):** All dialogs, buttons, and inputs must maintain valid ARIA labels, focus states, and keyboard navigability using Radix UI primitives.
6. **Automated Test Coverage:**
   - Business services must have **>= 85% unit test coverage** via Vitest.
   - Endpoints must have Supertest integration tests verifying success and error codes (400, 401, 403, 404).

---

## 7. Summary of Student Commits

| Commit ID | Title | Phase | Risk | Primary Files |
| --- | --- | --- | --- | --- |
| `STU-01` | Fix Inverted Match Score Formula | Phase 1 | Medium | `RecommendedInternships.tsx`, `skill-overlap.ts` |
| `STU-02` | Fix Scraped Listing CastError | Phase 1 | Medium | `match.controller.ts`, `InternshipDetail.tsx` |
| `STU-03` | Backend Resume Text Extraction Engine | Phase 2 | High | `resume-parser.service.ts`, `student-profile.service.ts` |
| `STU-04` | Resume Review & Profile Sync UI | Phase 2 | Medium | `ResumePage.tsx`, `ResumeUpload.tsx` |
| `STU-05` | Weighted Profile Completeness & Tips | Phase 2 | Low | `ProfileCompletion.tsx`, `student-profile.service.ts` |
| `STU-06` | Saved Internships (Bookmarks) Model & API | Phase 3 | Medium | `saved-job.model.ts`, `student-portal.controller.ts` |
| `STU-07` | Faceted Search & Filters in Job Search | Phase 3 | Medium | `SearchInternships.tsx`, `InternshipCard.tsx` |
| `STU-08` | Saved Internships Dashboard View | Phase 3 | Low | `SavedInternships.tsx`, `StudentDashboard.tsx` |
| `STU-09` | Unified Match Engine with Taxonomy Aliases | Phase 4 | High | `match.service.ts`, `match-score.utils.ts` |
| `STU-10` | Gap-Closing Course Recommendations | Phase 4 | Low | `InternshipDetail.tsx`, `studentCourses.service.ts` |
| `STU-11` | Application Withdrawal & Stage Timeline | Phase 5 | Medium | `application.model.ts`, `student-application.service.ts` |
| `STU-12` | Interactive Application Detail Modal | Phase 5 | Low | `Applications.tsx`, `ApplicationDetailDialog.tsx` |
| `STU-13` | Database Assessment Submission Engine | Phase 6 | High | `assessment-result.model.ts`, `student-content.service.ts` |
| `STU-14` | Assessment Persistence & Results Review UI | Phase 6 | Medium | `SkillEvaluation.tsx`, `QuizResult.tsx` |
| `STU-15` | Verified Skill Badges on Student Profile | Phase 6 | Low | `SkillTag.tsx`, `user.model.ts` |
| `STU-16` | Module Completion & Auto-Progress API | Phase 7 | High | `student-course.service.ts`, `enrollment.model.ts` |
| `STU-17` | Course Content Player & Module Checklist | Phase 7 | Medium | `CourseDetail.tsx`, `CourseModuleViewer.tsx` |
| `STU-18` | Peer Connection Request Workflow | Phase 8 | Low | `DashboardStudents.tsx`, `connection.service.ts` |
| `STU-19` | Student Notifications Center Upgrade | Phase 8 | Low | `NotificationsPage.tsx`, `NotificationItem.tsx` |
| `STU-20` | Mock Interview Student UI & Session Management | Phase 9 | High | `MockInterview.tsx`, `student-interview.service.ts` |
| `STU-21` | Interview Result Persistence & History Review | Phase 9 | High | `interview-session.model.ts`, `InterviewHistory.tsx` |
| `STU-22` | AI Skill-Gap Dashboard Widget | Phase 9 | Medium | `SkillGapWidget.tsx`, `skillGap.service.ts` |
