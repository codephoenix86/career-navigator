# Mentor Module – Major Project Implementation Roadmap

## 1. Requirement Traceability Matrix

| Official Requirement | Phase | Commit(s) | Current Status | Acceptance Criteria |
| --- | --- | --- | --- | --- |
| Monitor student performance | Phase 3 | MEN-06, MEN-07 | ❌ MISSING (mock data) | Mentor sees real per-student progress metrics |
| Track learning progress | Phase 3 | MEN-06 | ❌ MISSING | Module completion % shown per student per course |
| Identify areas requiring improvement | Phase 3 | MEN-07, AI-09 | ❌ MISSING | At-risk students flagged with low completion/score |
| Provide targeted guidance | Phase 3 | MEN-07, MEN-03 | ❌ MISSING | Mentor can send targeted notes to struggling students |
| Assessments & evaluations | Phase 4 | MEN-08, MEN-09, AI-06 | ❌ MISSING | Mentor creates/edits quizzes; AI assists generation |
| Course creation & management | Phase 1 ✅ | Existing | ✅ IMPLEMENTED | Mentor creates/edits/publishes courses |
| Live session scheduling | Phase 1 ✅ | Existing | ✅ IMPLEMENTED | Mentor schedules sessions with access codes |
| Student enrollment view | Phase 1 ✅ | Existing | ✅ IMPLEMENTED | Mentor sees enrolled students |
| AI-assisted mentoring | Phase 4 | MEN-09, AI-06, AI-09 | ❌ MISSING | AI suggests focus areas; generates draft assessments |
| Course Module system | Phase 2 | MEN-04, MEN-05 | ❌ MISSING | Mentor creates ordered modules with media content |
| Session attendance tracking | Phase 5 | MEN-10 | ❌ MISSING (stub only) | Attendance persisted per session per student |
| Analytics & reporting | Phase 6 | MEN-11 | ❌ MISSING | Per-course metrics; CSV export of student data |

---

## 2. Executive Summary

The Mentor module currently provides a basic set of functionalities for mentor registration, profile handling, course creation, live‑session scheduling, and student enrollment. The codebase contains the essential scaffolding (frontend pages, backend services, validators, and database models) but many features are partial, missing, or lack proper validation, testing, and error handling. This roadmap audits the existing implementation, identifies gaps, defines business rules, and outlines a phased, commit‑by‑commit plan to evolve the Mentor module into a production‑ready Learning Management System (LMS) for the **Career Navigator** major project.

---

## 3. Existing Implementation Audit

| # | Feature | Current Status | Front‑end Files (client) | Back‑end Files (server) | API Endpoints | DB Models / Relationships | Functional Gaps | Dependencies | Testing Needs |
| --- | ---------- | ---------------- | -------------------------- | ------------------------ | --------------- | -------------------------- | ----------------- | -------------- | --------------- |
| 1 | Mentor Dashboard | **PARTIALLY IMPLEMENTED** – UI exists and calls APIs, but many data points (course stats, session metrics) are placeholders. | `src/pages/mentor/Dashboard.tsx` | `src/services/mentor‑course.service.ts`, `src/services/mentor‑session.service.ts` | `GET /api/mentor/dashboard` (returns limited data) | No dedicated `MentorDashboard` model; aggregates `Course`, `Session`, `Enrollment` via joins. | Missing analytics (enrollment counts, session attendance), no pagination, limited error handling. | Auth middleware, Notification service. | Unit tests for service aggregation, integration test for `/api/mentor/dashboard`. |
| 2 | Mentor Profile Management | **IMPLEMENTED** – CRUD UI and API work, but profile verification and availability fields are absent. | `src/pages/mentor/MentorProfile.tsx` | `src/services/public‑mentors.service.ts` (read), generic user service | `GET /api/mentor/profile/:id`, `PUT /api/mentor/profile/:id` | `User` model (`role: mentor`) – stores name, bio, avatar. | No specialized fields for expertise, skills, availability; lacks validation for unique public slug. | Auth, file upload (avatar). | Tests for validation of profile updates, image upload security. |
| 3 | Course Creation | **IMPLEMENTED** – Mentor can create a course with title/description. | `src/pages/mentor/CourseEditor.tsx` (create mode) | `src/services/mentor‑course.service.ts` | `POST /api/mentor/courses` | `Course` model (`title`, `description`, `mentorId`, `status` enum: `draft \| published \| archived`). | No module hierarchy, no media uploads, no prerequisite handling. | `mentor‑validator` for basic fields. | Service unit tests, UI e2e flow for creation → draft state. |
| 4 | Course Editing & Publishing | **PARTIALLY IMPLEMENTED** – Edit UI works; publishing toggles `status` but no versioning or review workflow. | `src/pages/mentor/CourseEditor.tsx` (edit mode) | `src/services/mentor‑course.service.ts` | `PUT /api/mentor/courses/:id` | Same `Course` model. | No audit log of changes, cannot revert to previous version, missing checks that only owner can publish. | Auth, role‑based access. | Tests for status transitions, ownership checks. |
| 5 | Course Modules & Learning Content | **MISSING / PLACEHOLDER** – No `Module` model. UI shows only module titles (static JSON). | `src/pages/mentor/CourseEditor.tsx` (module list stub) | **No** `src/services/mentor‑module.service.ts` | **N/A** | No `Module` schema; modules are hard‑coded in frontend. | No persistence, no ordering, no content types (video, doc). | Needs new model and APIs. | Unit tests for new service, integration for module CRUD. |
| 6 | Student Enrollment (Mentor view) | **IMPLEMENTED** – Mentor can view enrollments for own courses. | `src/pages/mentor/MentorStudents.tsx` | `src/services/mentor‑enrollment.service.ts` | `GET /api/mentor/courses/:courseId/enrollments` | `Enrollment` model (`studentId`, `courseId`, `status` enum). | No enrollment approval workflow, no progress tracking, no bulk actions. | Notification service for new enrollment events. | Tests for enrollment listing, status filter. |
| 7 | Enrollment Management | **PARTIALLY IMPLEMENTED** – Mentor can change enrollment status via UI, but lacks state machine and audit. | `src/pages/mentor/EnrollmentDetail.tsx` | Same service as above | `PATCH /api/mentor/enrollments/:id` | `Enrollment` model. | No validation of illegal transitions, no email notifications to students. | Auth, email service (not present). | Tests for state transition rules. |
| 8 | Live Session Scheduling | **IMPLEMENTED** – Mentor can schedule a session (date, time, topic). | `src/pages/mentor/SessionScheduler.tsx` | `src/services/live‑session.service.ts` | `POST /api/mentor/sessions` | `LiveSession` model (`mentorId`, `courseId`, `title`, `startTime`, `duration`, `status`). | No capacity limits, no calendar integration, no reminders, no conflict detection. | `live‑session.validator.ts`. | Unit tests for date validation, conflict detection (to be added). |
| 9 | Session Editing & Cancellation | **IMPLEMENTED** – Edit UI exists; cancel changes `status` to `canceled`. | `src/pages/mentor/SessionEditor.tsx` | Same service | `PUT /api/mentor/sessions/:id`, `DELETE /api/mentor/sessions/:id` (soft‑delete) | `LiveSession` model. | No audit of changes, no automatic student notifications on cancel. | Notification service. | Tests for cancel flow and notification trigger. |
| 10 | Student Participation (Mentor view) | **PARTIAL** – Mentor can view list of students registered for a session, but attendance is not recorded. | `src/pages/mentor/SessionAttendance.tsx` (stub) | `src/services/mentor‑session.service.ts` | `GET /api/mentor/sessions/:id/participants` | `Enrollment` ↔ `LiveSession` many‑to‑many via join table (not defined). | No attendance marking UI, no persistence of attendance. | Needs new join model `SessionAttendance`. | Tests for participant fetch, future attendance API. |
| 11 | Student Progress Tracking | **MISSING** – No API or UI to show per‑student progress across courses/modules. | (None) | No `progress` fields on `Enrollment` or `CourseModule`. | N/A | `Enrollment.progress` does not exist. | No progress calculation, no reporting dashboards. | Requires DB migration, new service. | Tests for progress calculation logic. |
| 12 | Assessments & Evaluations | **MISSING** – No assessment models or routes for mentors. | (None) | No `assessment` service files. | N/A | No `Assessment`, `Question`, `Result` models. | No quiz creation, grading, or feedback flow. | Requires full LMS assessment subsystem. | Unit & integration tests for assessment lifecycle. |
| 13 | Mentor Notifications | **IMPLEMENTED (basic)** – Uses generic `notification.service.ts`; mentors receive generic notifications only. | `src/components/notification/*` | `src/services/notification.service.ts` | `POST /api/notifications` (generic) | `Notification` model (`userId`, `type`, `payload`). | No mentor‑specific notification types (e.g., assessment submitted, enrollment request). | Shared with other roles. | Tests for notification payload correctness per event. |
| 14 | Public Mentor Profiles | **IMPLEMENTED** – Public routes expose limited mentor info. | `src/pages/public/PublicMentorProfile.tsx` | `src/services/public‑mentors.service.ts` | `GET /api/public/mentors/:id` | `User` (role: mentor) limited fields. | No rating/review system, no searchable skill tags, no availability display. | Auth not required. | Tests for public data sanitization. |

---

## 4. Major‑Project Enhancements

### A. Mentor Profile & Discovery

- Add structured profile fields: **expertise**, **specialization**, **skill tags**, **years of experience**, **availability schedule**.
- Implement profile verification workflow (document upload, admin approval).
- Extend public profile API to include searchable skill tags and availability.
- Add mentor rating/review model and endpoint.

### B. Learning Management

- Introduce **CourseModule** model (`title`, `contentType`, `contentUrl`, `order`).
- Support rich content: video (YouTube/MP4), PDFs, markdown lessons.
- Enable **learning objectives** and **prerequisite** linking between courses.
- Implement versioning for courses (draft → published → archived) with audit log.
- Add **course progress** tracking (percentage, last‑accessed module).

### C. Enrollment Management

- Add **enrollment approval** (mentor can accept/reject pending requests).
- Implement **status workflow** (`pending → active → completed → withdrawn`).
- Provide bulk actions (accept all, reject selected).
- Add student list UI with filtering (by progress, grade).
- Store **progress** on `Enrollment` (`completedModules`, `percentage`).

### D. Live Mentoring Sessions

- Add **capacity** field to `LiveSession` and enforce at registration.
- Integrate **calendar invites** (iCal/Google Calendar links).
- Implement **reminders** (email + in‑app) using a background job (e.g., BullMQ).
- Add **attendance tracking** (`SessionAttendance` join table) with UI for mentors to mark present/absent.
- Support **rescheduling** with conflict detection (no overlapping sessions for same mentor).

### E. Assessment & Evaluation

- Create **Assessment** model (`courseId`, `title`, `type`, `maxScore`).
- Add **Question** model (`assessmentId`, `text`, `type`, `options`, `correctAnswer`).
- Implement **quiz creation UI** for mentors.
- Provide **auto‑grading** for multiple‑choice; manual grading interface for open‑ended.
- Persist **AssessmentResult** (`studentId`, `assessmentId`, `score`, `feedback`).
- Hook assessment events into mentor notifications.

### F. Student Progress & Analytics

- Build **progress dashboard** (course completion %, average quiz score, session attendance).
- Generate **at‑risk alerts** (low completion, missed sessions).
- Expose analytics API for mentors to download CSV reports.
- Visualize data with charts (Recharts in the dashboard).

### G. AI‑Assisted Mentoring

- **Recommendation engine**: suggest courses or modules based on student skill gaps (reuse existing skill‑match service).
- **Quiz draft generator**: mentor invokes AI to generate draft questions from course content; mentor reviews before publishing.
- **Learning material suggestions**: AI proposes supplemental videos/articles.
- **Skill‑gap summary**: AI summarizes a student's missing skills after assessments.
- All AI outputs must be **mentor‑approved** before becoming visible to students.

---

## 5. Business Rules

| Rule | Description |
| ------ | ------------- |
| **Course Ownership** | Only the mentor who created a course can edit, publish, archive, or delete it. Admins may override. |
| **Course Publication** | A course must be in `draft` state before `published`. Once `published`, modules become immutable unless a new version is created. |
| **Student Enrollment** | Students can enroll in any `published` course. Enrollment begins in `pending` state; mentor must **accept** to move to `active`. |
| **Multiple Enrollments** | A student may enroll in multiple courses simultaneously. |
| **Progress Calculation** | `percentage = (completedModules / totalModules) * 100`. Progress updates on module completion and assessment submission. |
| **Unpublish Handling** | If a published course is set to `archived`, existing enrollments move to `withdrawn` and students lose access. |
| **Session Scheduling Conflicts** | Mentor cannot schedule overlapping sessions (same `mentorId` + time range). System validates on creation/modification. |
| **Attendance Recording** | Attendance is recorded per `LiveSession` per student. Repeated absences may trigger an at‑risk alert. |
| **Course Completion** | Defined as `progress >= 100%` **and** all required assessments graded. |
| **Assessment Attempts** | Students may attempt an assessment up to **3** times; the highest score is kept. |
| **Evaluation Authority** | Mentor (or assigned co‑mentor) can manually adjust assessment scores and provide feedback. |
| **Notification Triggers** | New enrollment request → mentor notification. Enrollment acceptance/rejection → student notification. Session scheduled → student & mentor notifications. Session reminder (24h before). Assessment graded → student notification. |
| **Dependency on Student Module** | Student‑side APIs (`/api/student/...`) must expose enrollment list, progress endpoint, and assessment submission endpoint. |
| **Shared Infrastructure** | Authentication middleware, Notification service, and generic `User` model are shared across roles. |

---

## 6. Implementation Phases with Full Commit-Level Detail

---

### Phase 1 — Stabilize Existing Mentor Module

**Objective:** Ensure all implemented features work reliably with proper validation and error handling.
**Status:** CARRY-FORWARD from minor project phase.

---

#### Commit MEN-01: Mentor Dashboard Real Data Integration

- **Commit ID:** `MEN-01`
- **Message:** `fix(mentor): replace hardcoded dashboard metrics with live aggregated analytics`
- **Priority:** P0
- **Responsibilities:**
  - Remove static numbers ("42 students, 12 trainings") from `client/src/pages/mentor/MentorHome.tsx`
  - Create/upgrade `server/src/services/mentor-dashboard.service.ts` to return: `total_courses`, `total_enrollments`, `total_sessions`, `avg_course_completion_pct`, `upcoming_sessions_count`
  - `GET /api/mentor/dashboard` returns real aggregated data
  - Replace hardcoded mock arrays in `MentorHome` with API responses
- **Files:**
  - `client/src/pages/mentor/MentorHome.tsx`
  - `server/src/services/mentor-dashboard.service.ts`
  - `server/src/controllers/mentor-portal.controller.ts`
- **Dependencies:** `FOUND-01`
- **Acceptance Criteria:** Dashboard shows accurate course count matching DB; enrollment count reflects actual enrolled students
- **Tests:** Unit test for mentor dashboard aggregation service; integration test for dashboard endpoint

---

#### Commit MEN-02: Replace MOCK_TRAININGS with Database-Backed Training Sessions

- **Commit ID:** `MEN-02`
- **Message:** `feat(mentor): implement persistent training session model and replace mock data`
- **Priority:** P0
- **Responsibilities:**
  - The existing `MentorTrainings.tsx` uses `MOCK_TRAININGS` in-memory array — replace entirely
  - Live sessions already exist as `LiveSession` model — wire `MentorTrainings.tsx` to call `GET /api/mentor/sessions`
  - Add session type/category field to `LiveSession` model (`workshop`, `demo`, `lecture`, `Q&A`)
  - Render real session cards from API data
- **Files:**
  - `client/src/pages/mentor/MentorTrainings.tsx`
  - `server/src/routes/mentor.routes.ts`
  - `server/src/models/live-session.model.ts`
- **Dependencies:** `MEN-01`
- **Acceptance Criteria:** Trainings page displays sessions from DB, not from `MOCK_TRAININGS` constant
- **Tests:** Integration test confirming zero mock data in production path

---

#### Commit MEN-03: Replace MOCK_MESSAGES with Notification-Based Communication

- **Commit ID:** `MEN-03`
- **Message:** `fix(mentor): replace mock messages with notification-based student communication`
- **Priority:** P1
- **Responsibilities:**
  - `MentorMessage.tsx` uses `MOCK_MESSAGES` — replace with real notification data
  - Repurpose as a "Messages & Notifications" view reading from `GET /api/mentor/notifications`
  - Mentor can send a targeted notification/note to a specific student via `POST /api/mentor/notifications/send`
  - Add fields: `targetStudentId`, `message`, `type: "guidance_note"`
- **Files:**
  - `client/src/pages/mentor/MentorMessage.tsx`
  - `server/src/routes/mentor.routes.ts`
  - `server/src/services/notification.service.ts`
- **Dependencies:** `FOUND-10`, `FOUND-11`, `MEN-01`
- **Acceptance Criteria:** Mentor can send a note to a specific student; student receives it in their notifications
- **Tests:** Integration test for guidance note dispatch and student receipt

---

### Phase 2 — Course Module System

**Objective:** Introduce the missing `CourseModule` persistence layer and an interactive editor so mentors can build structured, ordered, media-rich course content.

---

#### Commit MEN-04: CourseModule Persistence Model & CRUD API

- **Commit ID:** `MEN-04`
- **Message:** `feat(mentor): implement course module model with ordered content and media support`
- **Priority:** P0
- **Responsibilities:**
  - Create `server/src/models/course-module.model.ts` with fields:
    - `courseId`, `title`, `description`, `order`, `contentType: "video" | "pdf" | "markdown"`, `contentUrl`, `duration`, `isRequired`, `createdAt`
  - API endpoints:
    - `GET /api/mentor/courses/:courseId/modules`
    - `POST /api/mentor/courses/:courseId/modules`
    - `PATCH /api/mentor/courses/:courseId/modules/:moduleId`
    - `DELETE /api/mentor/courses/:courseId/modules/:moduleId`
    - `PATCH /api/mentor/courses/:courseId/modules/reorder` (drag-and-drop order update)
  - Validate: only course owner can manage modules; `order` must be unique within course
- **Files:**
  - `server/src/models/course-module.model.ts` *(new)*
  - `server/src/routes/mentor.routes.ts`
  - `server/src/controllers/mentor-course.controller.ts`
  - `server/src/services/mentor-module.service.ts` *(new)*
- **Dependencies:** `FOUND-06` (cloud storage for video/PDF), `FOUND-04`
- **Acceptance Criteria:** Creating a module with `contentType: "video"` stores video URL; reordering modules updates `order` field atomically
- **Tests:** Integration tests for CRUD and reorder; ownership check test

---

#### Commit MEN-05: Course Module Editor UI

- **Commit ID:** `MEN-05`
- **Message:** `feat(mentor): build interactive course module editor with drag-drop reordering`
- **Priority:** P0
- **Responsibilities:**
  - Upgrade `client/src/pages/mentor/CourseEditor.tsx` module section:
    - List existing modules with drag-and-drop reordering (`react-beautiful-dnd` or `@dnd-kit`)
    - "Add Module" button opens `ModuleEditorDialog`
    - `ModuleEditorDialog` has: title, content type selector, file upload (video/PDF) or markdown editor
    - Per-module edit/delete actions
  - Connect to MEN-04 APIs
- **Files:**
  - `client/src/pages/mentor/CourseEditor.tsx`
  - `client/src/components/mentor/ModuleEditorDialog.tsx` *(new)*
  - `client/src/components/mentor/ModuleList.tsx` *(new)*
- **Dependencies:** `MEN-04`
- **Acceptance Criteria:** Mentor can add, edit, reorder, and delete course modules; changes persist across page reloads
- **Tests:** Component test for drag reorder and module form submission

---

### Phase 3 — Enrollment & Progress Tracking

**Objective:** Deliver real per-student progress data to mentors and surface at-risk students proactively.

---

#### Commit MEN-06: Real Student Progress Tracking API

- **Commit ID:** `MEN-06`
- **Message:** `feat(mentor): implement per-student course progress tracking dashboard`
- **Priority:** P0
- **Responsibilities:**
  - Replace `MentorStudents.tsx` fake progress (uses `profileCompletion`) with real data
  - Add `GET /api/mentor/courses/:courseId/students` returning enrolled students with:
    - `completedModules`, `totalModules`, `progressPct`, `lastAccessedAt`, `assessmentScores[]`
  - Add `GET /api/mentor/students/:studentId/progress` for per-student cross-course summary
  - `MentorStudents.tsx` calls real endpoint; renders progress bars per course
- **Files:**
  - `server/src/services/mentor-enrollment.service.ts`
  - `server/src/routes/mentor.routes.ts`
  - `client/src/pages/mentor/MentorStudents.tsx`
- **Dependencies:** `MEN-04`, `STU-16` (module completion endpoint that updates Enrollment)
- **Acceptance Criteria:** Student completing 2 of 4 modules is shown at 50% progress in mentor dashboard
- **Tests:** Integration test for progress endpoint accuracy; unit test for progress calculation

---

#### Commit MEN-07: At-Risk Student Identification & Mentor Alerts

- **Commit ID:** `MEN-07`
- **Message:** `feat(mentor): add at-risk student detection and dashboard alert panel`
- **Priority:** P1
- **Responsibilities:**
  - Define at-risk criteria:
    - `progressPct < 25% AND enrolled > 14 days`
    - OR `assessmentScore < 50% AND attempts >= 2`
  - Add `GET /api/mentor/students/at-risk` aggregation endpoint
  - Display "At-Risk Students" alert panel in `MentorHome.tsx` with direct "Send Guidance" action
  - Clicking "Send Guidance" opens the notification compose dialog (from MEN-03)
- **Files:**
  - `server/src/services/mentor-enrollment.service.ts`
  - `server/src/routes/mentor.routes.ts`
  - `client/src/pages/mentor/MentorHome.tsx`
  - `client/src/components/mentor/AtRiskPanel.tsx` *(new)*
- **Dependencies:** `MEN-06`, `MEN-03`
- **Acceptance Criteria:** Student enrolled 20 days with 10% progress appears in at-risk list; mentor can send them a targeted note with one click
- **Tests:** Unit test for at-risk detection algorithm; integration test for endpoint

---

### Phase 4 — Assessments & Evaluations

**Objective:** Build the full assessment lifecycle — creation, question bank, auto-grading, manual grading, and AI-assisted question generation.

---

#### Commit MEN-08: Assessment Creation Model & Mentor Quiz Builder

- **Commit ID:** `MEN-08`
- **Message:** `feat(mentor): implement assessment creation with question bank and auto-grading`
- **Priority:** P0
- **Responsibilities:**
  - Create `server/src/models/assessment.model.ts` with fields:
    - `courseId`, `title`, `type: "quiz" | "assignment"`, `maxAttempts` (default 3), `passingScore`, `questions[]`
  - Create `server/src/models/assessment-question.model.ts` with fields:
    - `assessmentId`, `questionText`, `type: "mcq" | "short_answer"`, `options[]`, `correctAnswer`, `explanation`, `points`
  - API endpoints:
    - `POST /api/mentor/courses/:courseId/assessments` — create assessment
    - `POST /api/mentor/assessments/:assessmentId/questions` — add question
    - `GET /api/mentor/assessments/:assessmentId/results` — view all student results
    - `PATCH /api/mentor/results/:resultId/grade` — manual grading for short-answer
  - MCQ auto-grading on student submission
- **Files:**
  - `server/src/models/assessment.model.ts` *(new)*
  - `server/src/models/assessment-question.model.ts` *(new)*
  - `server/src/services/mentor-assessment.service.ts` *(new)*
  - `server/src/routes/mentor.routes.ts`
- **Dependencies:** `MEN-04`, `STU-13` (student submission model must align)
- **Acceptance Criteria:** Mentor creates a 10-question MCQ quiz; student submits answers; mentor sees scores in results dashboard
- **Tests:** Integration test for assessment lifecycle; auto-grade accuracy test

---

#### Commit MEN-09: AI-Assisted Assessment Generation

- **Commit ID:** `MEN-09`
- **Message:** `feat(mentor): add ai question generation with mentor review gate for assessments`
- **Priority:** P1
- **Responsibilities:**
  - Add "Generate with AI" button in assessment question editor
  - Calls `POST /api/mentor/assessments/ai-generate` which proxies to `AI-06`
  - AI returns draft questions; mentor sees them in a review panel with "Accept / Reject / Edit" per question
  - Only accepted questions are added to the assessment
  - Mentor cannot publish AI questions without reviewing each one
- **Files:**
  - `client/src/components/mentor/AIQuestionReview.tsx` *(new)*
  - `server/src/routes/mentor.routes.ts`
  - `server/src/controllers/mentor-course.controller.ts`
- **Dependencies:** `MEN-08`, `AI-06`
- **Acceptance Criteria:** Clicking "Generate with AI" for skill "Python" returns 5 draft MCQ questions; mentor can selectively accept; accepted questions appear in the question bank
- **Tests:** Component test for review panel; integration test for AI proxy endpoint

---

### Phase 5 — Live Session Enhancements

**Objective:** Harden live sessions with capacity enforcement, overlap detection, and persistent attendance tracking.

---

#### Commit MEN-10: Session Capacity, Conflict Detection & Attendance Tracking

- **Commit ID:** `MEN-10`
- **Message:** `feat(mentor): add session capacity limits, overlap conflict detection, and attendance recording`
- **Priority:** P1
- **Responsibilities:**
  - Add `capacity: number` field to `LiveSession` model; enforce on student registration
  - Conflict detection on `POST /api/mentor/sessions`: query overlapping sessions for same mentor
  - Create `SessionAttendance` model: `sessionId`, `studentId`, `attended: boolean`, `joinedAt`
  - Add `POST /api/mentor/sessions/:id/attendance` for mentor to mark attendance
  - `GET /api/mentor/sessions/:id/participants` returns students + attendance status
- **Files:**
  - `server/src/models/live-session.model.ts`
  - `server/src/models/session-attendance.model.ts` *(new)*
  - `server/src/services/live-session.service.ts`
  - `client/src/pages/mentor/SessionAttendance.tsx`
- **Dependencies:** `MEN-06`, `FOUND-10`
- **Acceptance Criteria:** Scheduling overlapping sessions returns `409 Conflict`; marking attendance persists to `SessionAttendance`; full session appears in mentor session list
- **Tests:** Integration test for conflict detection; attendance marking flow

---

### Phase 6 — Mentor Analytics Dashboard

**Objective:** Provide mentors with aggregated course and session performance metrics with CSV export capability.

---

#### Commit MEN-11: Comprehensive Mentor Analytics & CSV Export

- **Commit ID:** `MEN-11`
- **Message:** `feat(mentor): build comprehensive analytics dashboard with course completion and session metrics`
- **Priority:** P1
- **Responsibilities:**
  - Create `GET /api/mentor/analytics` returning:
    - Per-course: enrollment count, avg completion %, pass rate, avg assessment score
    - Per-session: attendance count, attendance rate
    - Overall: total students taught, most popular course, highest performing cohort
  - Add "Analytics" tab to mentor navigation
  - Create `client/src/pages/mentor/MentorAnalytics.tsx` with chart visualizations (Recharts)
  - Add "Export to CSV" for student progress data (name, course, progress, score)
- **Files:**
  - `server/src/services/mentor-dashboard.service.ts`
  - `server/src/routes/mentor.routes.ts`
  - `client/src/pages/mentor/MentorAnalytics.tsx` *(new)*
- **Dependencies:** `MEN-06`, `MEN-08`, `MEN-10`
- **Acceptance Criteria:** Analytics page shows accurate per-course metrics; CSV export downloads student data
- **Tests:** Unit test for analytics aggregation; integration test for CSV export

---

## 7. Engineering Standards Checklist

- **Authentication & Authorization** – Use existing JWT middleware; verify `mentorId` matches resource owner on every mutating endpoint.
- **Input Validation** – Leverage `express-validator` (as in existing validators) for all new endpoints.
- **Error Handling** – Consistent error response shape (`code`, `message`, `details`).
- **Database Transactions** – Wrap multi‑table operations (e.g., enrollment approval + notification) in a transaction.
- **Time‑zone Management** – Store all timestamps in UTC; convert to user's zone on the client using `date-fns-tz`.
- **File Upload Security** – Scan avatars, verification documents, and media uploads; limit size to 5 MB.
- **Performance** – Add appropriate indexes for search fields (`skill`, `status`, `startTime`). Use pagination on list endpoints.
- **Testing** – Unit, integration, and end‑to‑end tests for each commit; CI pipeline must enforce ≥ 80 % coverage.
- **Documentation** – Update OpenAPI spec, add markdown docs under `docs/api/mentor/`, and keep `README` sections in sync.
- **CI/CD** – New migrations must be runnable via existing `npm run migrate` script; deployment config unchanged.

---

## 8. Open Items & Risks

| Item | Risk | Mitigation |
| ------ | ------ | ------------ |
| New DB migrations (module, assessment, attendance) | Migration failures on existing production data. | Write reversible migrations, test on a copy of the DB, add backup step in deployment script. |
| AI integration (Gemini) | Rate limits / cost overruns. | Implement usage throttling, cache generated content, require mentor approval before any AI‑generated content is persisted. |
| Background job scheduler (reminders) | No existing job runner. | Introduce lightweight `node‑cron` for proof‑of‑concept; later migrate to BullMQ if scaling needed. |
| Complex state machines (enrollment, session) | Inconsistent data if transitions are not atomic. | Encapsulate transitions in service layer with DB transaction and validation. |
| At-risk algorithm tuning | Thresholds may produce false positives or miss real cases. | Make thresholds configurable; collect mentor feedback and iterate. |
| `STU-16` / `STU-13` cross-module dependency | Student module changes may break progress or submission alignment. | Define shared interfaces in `shared/types/`; coordinate via cross-module integration tests. |

---

## 9. References

- **Backend routes**: `server/src/routes/mentor.routes.ts`, `live-session.routes.ts`, `public-mentors.routes.ts`.
- **Services**: `mentor‑course.service.ts`, `mentor‑enrollment.service.ts`, `live‑session.service.ts`.
- **Validators**: `mentor‑course.validator.ts`, `live‑session.validator.ts`.
- **Models**: `user.model.ts`, `course.model.ts`, `enrollment.model.ts`, `live-session.model.ts`.
- **Frontend pages**: `client/src/pages/mentor/*` (Dashboard, MentorProfile, CourseEditor, SessionScheduler, etc.).
- **Public pages**: `client/src/pages/public/PublicMentorProfile.tsx`.
- **Existing tests**: See `client/src/test/` for UI unit tests and `server/src/test/` for service tests.
- **Cross-module dependencies**: `docs/todo/02-student.md` (STU-13, STU-16), `docs/todo/AI.md` (AI-06, AI-09).

---

## 10. Summary of All Mentor Commits

| Commit | Title | Phase | Priority | Primary Files |
| -------- | ------- | ------- | ---------- | --------------- |
| `MEN-01` | Real Dashboard Metrics | Phase 1 Stabilization | P0 | `MentorHome.tsx`, `mentor-dashboard.service.ts` |
| `MEN-02` | Replace MOCK_TRAININGS | Phase 1 Stabilization | P0 | `MentorTrainings.tsx` |
| `MEN-03` | Notification-Based Communication | Phase 1 Stabilization | P1 | `MentorMessage.tsx`, `notification.service.ts` |
| `MEN-04` | CourseModule Model & CRUD API | Phase 2 Course Modules | P0 | `course-module.model.ts`, `mentor-module.service.ts` |
| `MEN-05` | Module Editor UI | Phase 2 Course Modules | P0 | `CourseEditor.tsx`, `ModuleEditorDialog.tsx` |
| `MEN-06` | Real Student Progress API | Phase 3 Enrollment | P0 | `mentor-enrollment.service.ts`, `MentorStudents.tsx` |
| `MEN-07` | At-Risk Student Detection | Phase 3 Enrollment | P1 | `AtRiskPanel.tsx`, `mentor-enrollment.service.ts` |
| `MEN-08` | Assessment Creation & Quiz Builder | Phase 4 Assessments | P0 | `assessment.model.ts`, `mentor-assessment.service.ts` |
| `MEN-09` | AI-Assisted Assessment Generation | Phase 4 Assessments | P1 | `AIQuestionReview.tsx`, AI-06 integration |
| `MEN-10` | Session Capacity & Attendance | Phase 5 Sessions | P1 | `session-attendance.model.ts`, `live-session.service.ts` |
| `MEN-11` | Analytics Dashboard & CSV Export | Phase 6 Analytics | P1 | `MentorAnalytics.tsx`, `mentor-dashboard.service.ts` |
