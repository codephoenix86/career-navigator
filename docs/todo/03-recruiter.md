# Recruiter Module & Talent Acquisition Roadmap — Major Project Implementation Plan

## 1. Requirement Traceability Matrix

| Official Requirement | Phase | Commit(s) | Current Status | Acceptance Criteria |
|---|---|---|---|---|
| Internship posting | Phase 1 ✅ | REC-04, REC-05 | IMPLEMENTED | Recruiter creates active job listings |
| Job requirement specification | Phase 2 | REC-04, REC-05 | PARTIALLY IMPLEMENTED (no eligibility) | Recruiter specifies skills, CGPA, branches, deadline |
| Review applicants | Phase 1 ✅ | REC-07, REC-08 | PARTIALLY IMPLEMENTED (no pagination) | Recruiter views all applicants with filtering |
| AI candidate-job matching | Phase 2 | REC-11, REC-19, AI-04 | BROKEN (fake jitter) | Semantic match scores replace synthetic scores |
| Identify suitable candidates | Phase 2 | REC-09, REC-11, REC-12 | BROKEN (fake scores) | Recruiter sees multi-dimensional authentic scores |
| Progress dashboards | Phase 2 | REC-15, REC-16 | PARTIALLY IMPLEMENTED (hardcoded) | Live funnel analytics with real aggregated data |

---

## 2. Executive Summary & Architectural Vision

This specification defines the complete major-project implementation plan for the **Recruiter Module** of **Career Navigator**.

In the minor project, recruiter functionality established basic job creation, a high-level overview dashboard, and applicant status updates. However, the existing implementation is constrained by critical operational bottlenecks, an artificial listing limit (`slice(0, 3)`), broken resume viewer links, unhandled N+1 database queries, completely synthetic/fake applicant match breakdowns, and an unwired settings page.

### Architectural Vision for the Major Project

The upgraded Recruiter experience will serve as a **Production-Grade Applicant Tracking System (ATS)** by:

1. **Eliminating Artificial Limits & Display Bugs:** Removing hardcoded `.slice(0, 3)` pagination blocks, wiring company profile settings, and resolving resume preview URL origin mismatches.
2. **Delivering a Complete Internship Lifecycle:** Expanding simple binary `isActive` flags into a robust lifecycle (`Draft`, `Active`, `Closed`, `Expired`) with application deadlines and configurable eligibility criteria (minimum CGPA, allowed branches, graduation year).
3. **Replacing Synthetic Scores with Authentic Matching:** Eradicating pseudo-random bitwise jitter (`stableMatchBreakdown`) and introducing genuine multi-dimensional evaluation (verified skills, relevant academic background, and project experience).
4. **Providing Seamless Candidate Management:** Enabling job-specific applicant filtering, deep candidate profile reviews, bulk shortlisting/rejection, and direct interview scheduling.
5. **Real Hiring Funnel Analytics:** Replacing static hardcoded trends (`+15 this week`) with live funnel conversion metrics, time-series applicant analytics, and CSV data export.

---

## 3. Step 1: Existing Implementation Audit

| Workflow / Feature | Status | Frontend Files | Backend Files | Models | Existing APIs | Business Rules & Identified Flaws |
| --- | --- | --- | --- | --- | --- | --- |
| **Recruiter Dashboard** | `PARTIALLY IMPLEMENTED` | `client/src/pages/recruiter/Overview.tsx`, `components/recruiter/ApplicantStatusChart.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-dashboard.service.ts` | `Job`, `Application` | `GET /api/recruiter/dashboard` | Aggregates listing and application counts. **Flaw:** Trend indicators (`+15 this week`, `+3 scheduled`) are hardcoded strings; no time-series analytics. |
| **Recruiter Profile** | `BROKEN` | `client/src/pages/recruiter/RecruiterSettings.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-profile.service.ts` | `User` | `GET /api/recruiter/profile`, `PATCH /api/recruiter/profile` | **Critical Bug:** `RecruiterSettings.tsx#L29` has `<Button>Save Changes</Button>` with no `onClick` handler. Clicking Save does nothing; settings cannot be saved. |
| **Internship Creation** | `IMPLEMENTED` | `client/src/pages/recruiter/PostInternship.tsx`, `components/recruiter/PostInternshipForm.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-job.service.ts` | `Job` | `POST /api/recruiter/jobs` | Creates active `Job` document assigned to `req.user.userId`. Lacks deadline selection, draft status, and student eligibility criteria. |
| **Internship Editing** | `IMPLEMENTED` | `client/src/components/recruiter/PostInternshipForm.tsx` (edit mode via `?edit=`) | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-job.service.ts` | `Job` | `PATCH /api/recruiter/jobs/:jobId` | Validates recruiter ownership and updates allowed fields. Does not validate whether closing an internship should notify pending applicants. |
| **Internship Deletion / Close** | `PARTIALLY IMPLEMENTED` | `client/src/pages/recruiter/MyListings.tsx#closeJob` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-job.service.ts` | `Job` | `PATCH /api/recruiter/jobs/:jobId/close` | Sets `isActive: false`. Lacks true soft-delete/archive, and no deletion route exists if an internship was created in error. |
| **Internship Listing View** | `BROKEN` | `client/src/pages/recruiter/MyListings.tsx`, `components/recruiter/ListingCard.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-job.service.ts` | `Job`, `Application` | `GET /api/recruiter/jobs` | **Critical Flaw:** `MyListings.tsx#L53` hardcodes `jobs.slice(0, 3)`. Recruiters can never view more than 3 listings. Backend has an N+1 query problem executing `Application.countDocuments` inside `.map()`. |
| **Applicant Listing** | `PARTIALLY IMPLEMENTED` | `client/src/pages/recruiter/ApplicantsList.tsx`, `components/recruiter/ApplicantCard.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-applicant.service.ts` | `Application`, `Job`, `User` | `GET /api/recruiter/applicants` | Fetches applications across all jobs. **Flaw:** Lacks `jobId` filter (dumps all jobs into one flat list), lacks pagination, and lacks sorting by match score or submission date. |
| **Resume & Candidate View** | `BROKEN` | `client/src/components/recruiter/ApplicantCard.tsx#L70` | `server/src/services/recruiter-applicant.service.ts` | `User` | `GET /uploads/resumes/**` | **Critical Bug:** `ApplicantCard.tsx` opens `window.open(applicant.resumeUrl)`. Relative path resolves to frontend host (`localhost:8080`), failing with a 404 error since Express serves port 5000. Recruiter cannot open candidate full profile. |
| **Applicant Filtering & Sorting** | `PARTIALLY IMPLEMENTED` | `client/src/components/recruiter/ApplicantStatusFilter.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-applicant.service.ts` | `Application` | `GET /api/recruiter/applicants?status=` | Filters by recruiter status label (`Pending`, `Shortlisted`, `Interview`, `Accepted`, `Rejected`). Lacks search by applicant name, skill filter, or minimum match score threshold. |
| **Skill-Based Applicant Matching** | `BROKEN` | `client/src/components/recruiter/ApplicantMatchStats.tsx` | `server/src/utils/match-score.utils.ts#stableMatchBreakdown` | `Application` | N/A (Derived in mapper) | **Critical Deception:** Backend generates "Experience Match" and "Education Match" using bitwise string hashing with random jitter (`jitter(8, 7)`). Scores shown to recruiters are completely fake. |
| **Application Status Updates** | `IMPLEMENTED` | `client/src/components/recruiter/ApplicantStatusSelect.tsx`, `ApplicantCard.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/recruiter-applicant.service.ts` | `Application`, `Notification` | `PATCH /api/recruiter/applications/:id` | Maps recruiter labels to internal DB statuses, verifies recruiter ownership, and triggers student notification. Lacks recruiter notes or interview date input. |
| **Recruiter Notifications** | `PARTIALLY IMPLEMENTED` | `client/src/pages/recruiter/RecruiterNotifications.tsx`, `components/NotificationBell.tsx` | `server/src/controllers/recruiter-portal.controller.ts`, `services/notification.service.ts` | `Notification` | `GET /api/recruiter/notifications`, `PATCH /api/recruiter/notifications/:id/read` | Triggers notification when student applies (`new_applicant`). UI lacks "Mark all as read" button and pagination. |
| **Public Recruiter Profile** | `IMPLEMENTED` | `client/src/pages/recruiter/PublicRecruiterProfile.tsx`, `Recruiters.tsx` | `server/src/controllers/public-recruiters.controller.ts`, `services/public-recruiters.service.ts` | `User`, `Job` | `GET /api/recruiters`, `GET /api/recruiters/:id` | Public directory renders recruiter cards and active job postings. |

---

## 4. Step 2: Major Project Enhancements

### A. Internship Lifecycle & Eligibility Governance

- **Full Lifecycle Management:** Transition from boolean `isActive` to state-based `status: "draft" | "active" | "closed" | "expired"`.
- **Application Deadlines & Auto-Expiration:** Allow recruiters to set an `applicationDeadline`. When the deadline passes, listings transition automatically to `expired` status and hide from student search feeds.
- **Configurable Eligibility Criteria:** Enable recruiters to specify minimum criteria:
  - Minimum CGPA (e.g. $\ge 7.5$)
  - Allowed Academic Branches (e.g. CSE, IT, ECE)
  - Eligible Graduation Batches (e.g. 2026, 2027)
  - Number of Open Positions (`openings: number`)
- **Draft Mode:** Enable recruiters to save incomplete job postings without publishing them immediately to students.

### B. Applicant Screening & Talent Pool Management

- **Job-Specific Filtering:** Enable recruiters to select a specific job posting from a dropdown to review applicants dedicated strictly to that position.
- **Advanced Multi-Facet Search:** Filter candidates by:
  - Minimum Match Score (e.g., show only candidates $\ge 75\%$)
  - Verified Skills (filtering for students who passed platform assessments)
  - Academic criteria (College, Branch, CGPA)
  - Application Date Range
- **Candidate Profile Drawer:** Build an interactive slide-over drawer displaying the applicant's complete profile: college, branch, CGPA, semester, projects, achievements, coding profile handles (GitHub, LeetCode), verified skill badges, and in-app PDF resume preview.
- **Bulk Applicant Operations:** Allow recruiters to select multiple applicants via checkboxes and perform batch actions: Bulk Shortlist, Bulk Move to Interview, or Bulk Reject with personalized notification templates.

### C. Authentic Candidate Matching & Scoring

- **Eradicate Synthetic Hashing:** Permanently delete `stableMatchBreakdown` and its pseudo-random bitwise jitter.
- **Multi-Dimensional Measured Scoring:**
  - **Skill Match ($50\%$ weight):** Exact case-insensitive overlap ratio between student skills and job required skills, with bonus weight for assessment-verified skills.
  - **Education Match ($25\%$ weight):** Proximity score based on degree relevance, branch match, and CGPA exceeding recruiter thresholds.
  - **Experience & Project Match ($25\%$ weight):** Measured score based on student's project count and relevant experience summary keywords matching job description tokens.
- **Explainable Match Drawer:** Allow recruiters to click an applicant's score badge to inspect an exact breakdown: *Matched Skills*, *Missing Skills*, *Verified Competencies*, and *Eligibility Flags*.

### D. Interview Scheduling & Candidate Communication

- **Interview Scheduler Dialog:** When advancing a candidate to `Interview`, open a modal allowing the recruiter to specify:
  - Interview Date and Time
  - Mode (Google Meet, Zoom, On-site)
  - Meeting Link / Location
  - Instructions / Agenda
- **Candidate Notification & Calendar Invite:** Automatically dispatch an in-app notification and email alert containing meeting details and a downloadable `.ics` calendar file.

### E. Recruitment Analytics & Reporting

- **Real-Time Hiring Funnel:** Compute conversion rates through each stage ($Applied \rightarrow Shortlisted \rightarrow Interview \rightarrow Offer \rightarrow Hired$).
- **Weekly Applicant Volume Trends:** Replace hardcoded strings (`+15 this week`) with real 7-day and 30-day aggregation comparing current volume against preceding periods.
- **Candidate Pool Export:** Enable recruiters to export filtered applicant tables to CSV / Excel for offline panel review and compliance reporting.

---

## 5. Step 3: Business Rules & State Transition Matrix

### 5.1 Role Authorization & Ownership Rules

1. **Listing Ownership:** A recruiter can only view, edit, close, or delete listings where `Job.recruiterId === req.user.userId`.
2. **Applicant Access Lockdown:** A recruiter can only view applicant records for jobs they personally own. Querying applications belonging to other companies returns `403 Forbidden`.
3. **Verified Recruiter Privilege:** Only recruiters with `isVerified: true` (or during dev mode) can publish live listings to public search.

### 5.2 Application State Transition Matrix

The platform strictly enforces valid stage progression to prevent illegal status leaps:

```mermaid
stateDiagram-v2
    [*] --> Applied: Student Applies
    Applied --> Screening: Recruiter Shortlists
    Applied --> Rejected: Recruiter Rejects
    Screening --> Interview: Recruiter Schedules Interview
    Screening --> Rejected: Recruiter Rejects
    Interview --> Offer: Recruiter Extends Offer
    Interview --> Rejected: Recruiter Rejects
    Offer --> Accepted: Student Accepts
    Offer --> Rejected: Student / Recruiter Declines
    Applied --> Withdrawn: Student Retracts
    Screening --> Withdrawn: Student Retracts
    Rejected --> [*]
    Accepted --> [*]
    Withdrawn --> [*]
```

| Current Status (Internal) | Recruiter UI Label | Permitted Next Statuses | Blocked / Invalid Transitions |
| --- | --- | --- | --- |
| `Applied` | `Pending` | `Screening` (Shortlist), `Rejected` | Direct jump to `Offer` or `Accepted` |
| `Screening` | `Shortlisted` | `Interview`, `Rejected` | Reversion to `Applied` |
| `Interview` | `Interview` | `Offer` (Accepted), `Rejected` | Reversion to `Screening` |
| `Offer` | `Accepted` | `Rejected` (if offer rescinded) | Reversion to `Interview` |
| `Rejected` | `Rejected` | `Screening` (reconsideration only) | Direct jump to `Offer` |
| `Withdrawn` | `Withdrawn` | None (Terminal state) | Any modification |

---

## 6. Implementation Phases & Commit Specifications

```mermaid
flowchart LR
    P1[Phase 1: Stabilization & Bug Fixes] --> P2[Phase 2: Internship Lifecycle]
    P2 --> P3[Phase 3: Applicant Screening & Profile Drawer]
    P3 --> P4[Phase 4: Authentic Matching Engine]
    P4 --> P5[Phase 5: Interview Scheduling]
    P5 --> P6[Phase 6: Recruitment Analytics]
    P6 --> P7[Phase 7: Security & Audit Logging]
    P7 --> P8[Phase 8: AI-Enhanced Candidate Discovery]
```

---

### Phase 1: Stabilization, Defect Remediation & Core Fixes

**Objective:** Fix high-priority defects causing data truncation, broken resume links, and non-functional settings.  
**Current state:** Recruiter listings are limited to 3 via `.slice(0, 3)`; resume links 404; settings page Save button has no handler.  
**Target state:** All recruiter listings are viewable with pagination; resumes open cleanly; settings persist to database.  
**Dependencies:** `FOUND-01` (shared response envelope), `FOUND-07` (resume URL resolution).

#### Commit REC-01: Remove Hardcoded Listing Slice and Add Server Pagination

- **Suggested commit message:** `fix(recruiter): remove hardcoded slice limit and implement server-side pagination for listings`
- **Responsibilities:**
  - Remove `jobs.slice(0, 3)` in `client/src/pages/recruiter/MyListings.tsx#L53`.
  - Replace N+1 query in `server/src/services/recruiter-job.service.ts#L35-L55` with a single `$lookup` / `$group` aggregation to count applicants.
  - Add query parameters `page` and `limit` to `GET /api/recruiter/jobs`.
  - Add pagination controls (Previous/Next, page numbers) to `MyListings.tsx`.
- **Files/Modules Affected:**
  - `client/src/pages/recruiter/MyListings.tsx`
  - `server/src/services/recruiter-job.service.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/validators/recruiter.validator.ts`
- **Expected outcomes:**
  - Recruiters with more than 3 listings can browse their full job catalog without artificial truncation.
  - Backend query efficiency improves from $O(N)$ database roundtrips to a single aggregated query.
- **Acceptance criteria:**
  - A recruiter with 10 listings sees all 10 listings across paginated views.
- **Tests:**
  - Unit test for `recruiterJobService.listJobs` asserting aggregation structure.
  - Integration test for `GET /api/recruiter/jobs?page=1&limit=5`.

#### Commit REC-02: Fix Resume URL Origin Resolution in Recruiter Applicant Cards

- **Suggested commit message:** `fix(recruiter): resolve applicant resume url origin mismatch and add fallback viewer link`
- **Responsibilities:**
  - In `client/src/components/recruiter/ApplicantCard.tsx#L70`, replace raw `window.open(applicant.resumeUrl)` with the centralized `resolveFileUrl` helper from `FOUND-07`.
  - Ensure cloud CDN URLs (Cloudinary/S3) open directly; local server paths prefix with `VITE_API_URL`.
  - If applicant has no resume, display an informative toast rather than attempting window navigation.
- **Files/Modules Affected:**
  - `client/src/components/recruiter/ApplicantCard.tsx`
  - `client/src/utils/url.utils.ts`
- **Expected outcomes:**
  - Clicking "View Resume" in the recruiter applicant pipeline reliably opens the PDF in a new tab without 404 errors.
- **Acceptance criteria:**
  - Clicking "View Resume" for a candidate whose resume is `/uploads/resumes/test.pdf` navigates to `http://localhost:5000/uploads/resumes/test.pdf`, not `http://localhost:8080/...`.
- **Tests:**
  - Component test for `ApplicantCard` verifying `window.open` is called with the resolved absolute origin.

#### Commit REC-03: Wire Recruiter Company Settings Form to Live API

- **Suggested commit message:** `fix(recruiter): wire company settings form to live patch api with form state management`
- **Responsibilities:**
  - Refactor `client/src/pages/recruiter/RecruiterSettings.tsx`:
    - Add local state for `companyName` and `companyEmail`.
    - Populate initial values via `recruiterPortalService.getProfile()` or `useAuth()`.
    - Attach `handleSave` to the `<Button>Save Changes</Button>` element.
    - Call `recruiterPortalService.updateProfile({ companyName, companyEmail })`.
    - Provide loading state spinner and success/error toasts.
- **Files/Modules Affected:**
  - `client/src/pages/recruiter/RecruiterSettings.tsx`
  - `client/src/services/recruiterPortal.service.ts`
- **Expected outcomes:**
  - Recruiters can successfully edit and persist their company name and official contact email.
- **Acceptance criteria:**
  - Modifying company name, clicking "Save Changes", and refreshing the page retains the updated name.
- **Tests:**
  - Component test for `RecruiterSettings` asserting submit button dispatches `updateProfile` with form values.

---

### Phase 2: Complete Internship Lifecycle & Listing Management

**Objective:** Implement a comprehensive internship lifecycle supporting drafts, auto-expiration, application deadlines, and student eligibility criteria.  
**Current state:** Postings are binary active/inactive; no deadlines; no eligibility checks; no draft mode.  
**Target state:** Full status transitions (`draft`, `active`, `closed`, `expired`), configurable eligibility criteria, and job deletion.  
**Dependencies:** Phase 1, `FOUND-04` (parameter validation).

#### Commit REC-04: Internship Lifecycle Schema & Eligibility Criteria

- **Suggested commit message:** `feat(recruiter): expand job schema with status lifecycle, deadlines, and eligibility criteria`
- **Responsibilities:**
  - Upgrade `server/src/models/job.model.ts`:
    - Add `status: "draft" | "active" | "closed" | "expired"` (default: `"active"`).
    - Add `applicationDeadline: Date | null`.
    - Add `openingsCount: number` (default: 1).
    - Add `eligibility: { minCgpa?: number, allowedBranches?: string[], allowedBatches?: string[] }`.
    - Add index: `{ recruiterId: 1, status: 1, applicationDeadline: 1 }`.
  - Update `createRecruiterJobSchema` and `updateRecruiterJobSchema` to validate the new fields.
- **Files/Modules Affected:**
  - `server/src/models/job.model.ts`
  - `server/src/validators/recruiter.validator.ts`
  - `server/src/services/recruiter-job.service.ts`
- **Expected outcomes:**
  - Recruiters can define structured hiring parameters that automatically enforce eligibility during student applications.
- **Acceptance criteria:**
  - Database stores deadlines, openings, and academic eligibility requirements on `Job` records.
- **Tests:**
  - Integration test for `POST /api/recruiter/jobs` validating deadline date and eligibility schema.

#### Commit REC-05: Post & Edit Internship Form Upgrade

- **Suggested commit message:** `feat(recruiter): upgrade post internship form with deadline picker, eligibility fields, and draft toggle`
- **Responsibilities:**
  - Upgrade `client/src/components/recruiter/PostInternshipForm.tsx`:
    - Add Date Picker for Application Deadline.
    - Add Number Input for Open Positions.
    - Add Inputs for Minimum CGPA and Branch Selection (Multi-select: CSE, IT, ECE, Mechanical, etc.).
    - Add "Save as Draft" vs. "Publish Immediately" button controls.
  - Update `recruiterPortalService.ts` types to support the extended payload.
- **Files/Modules Affected:**
  - `client/src/components/recruiter/PostInternshipForm.tsx`
  - `client/src/services/recruiterPortal.service.ts`
  - `client/src/types/recruiter.types.ts`
- **Expected outcomes:**
  - Recruiters have full control over the terms, criteria, and publication state of their listings.
- **Acceptance criteria:**
  - Saving as Draft sets `status: "draft"`, preventing the job from appearing in public student searches.
- **Tests:**
  - Component test for `PostInternshipForm` asserting draft vs. publish payload differences.

#### Commit REC-06: Internship Deletion & Archive Management

- **Suggested commit message:** `feat(recruiter): add internship deletion endpoint with applicant protection safeguards`
- **Responsibilities:**
  - Add backend route: `DELETE /api/recruiter/jobs/:jobId`.
  - Implement business rules:
    - If job has 0 applicants: perform hard delete.
    - If job has existing applicants: perform soft-delete (`status = "closed"`, `isArchived = true`) to protect applicant historical data.
  - Add "Delete / Archive" action button with confirmation dialog to `ListingCard.tsx`.
- **Files/Modules Affected:**
  - `server/src/routes/recruiter.routes.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/services/recruiter-job.service.ts`
  - `client/src/components/recruiter/ListingCard.tsx`
  - `client/src/pages/recruiter/MyListings.tsx`
- **Expected outcomes:**
  - Recruiters can safely remove erroneous listings without corrupting student application tracking.
- **Acceptance criteria:**
  - Attempting to delete a listing with 5 applicants archives the job rather than dropping historical records.
- **Tests:**
  - Integration test for `DELETE /api/recruiter/jobs/:jobId` asserting soft-delete behavior when applications exist.

---

### Phase 3: Advanced Applicant Screening, Filtering & Candidate Profile Drawer

**Objective:** Allow recruiters to filter applicants by specific jobs, search by candidate name or skill, and inspect full candidate profiles.  
**Current state:** All applicants for all jobs are mixed in one list; no pagination; candidate card shows only 4 text items.  
**Target state:** Job-specific applicant filtering, search by name/skill, pagination, and full candidate profile drawer.  
**Dependencies:** Phase 1, `FOUND-08` (compound indexes).

#### Commit REC-07: Job-Specific Applicant Filtering & Multi-Param Query API

- **Suggested commit message:** `feat(recruiter): add job-specific applicant filtering, text search, and pagination to applicant api`
- **Responsibilities:**
  - Upgrade `GET /api/recruiter/applicants` in `server/src/controllers/recruiter-portal.controller.ts`.
  - Accept query parameters:
    - `jobId`: optional Mongo ObjectId filtering applicants for a single listing.
    - `status`: `all` | `Pending` | `Shortlisted` | `Interview` | `Accepted` | `Rejected`.
    - `q`: string searching candidate name or email.
    - `minScore`: number filtering candidates $\ge$ score.
    - `page`, `limit`: pagination parameters (default: page 1, limit 15).
  - Return pagination metadata `{ applicants, total, page, totalPages }`.
- **Files/Modules Affected:**
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/services/recruiter-applicant.service.ts`
  - `server/src/validators/recruiter.validator.ts`
- **Expected outcomes:**
  - Fast, indexed applicant retrieval filtered precisely by job and candidate qualifications.
- **Acceptance criteria:**
  - Calling `/api/recruiter/applicants?jobId=XYZ&status=Shortlisted` returns only shortlisted candidates for that specific job.
- **Tests:**
  - Integration test verifying multi-parameter filtering and pagination response envelope.

#### Commit REC-08: Applicant Management Filter Bar & Job Selector UI

- **Suggested commit message:** `feat(recruiter): build job selector dropdown, candidate search bar, and score filter UI`
- **Responsibilities:**
  - Upgrade `client/src/pages/recruiter/ApplicantsList.tsx`:
    - Add a Job Selector dropdown at the top (`"All Job Postings"` or choose specific listing).
    - Add candidate name/email search input.
    - Add a minimum match score slider / select ($0\%$, $50\%$, $75\%$, $90\%$).
    - Connect pagination controls to backend page state.
- **Files/Modules Affected:**
  - `client/src/pages/recruiter/ApplicantsList.tsx`
  - `client/src/components/recruiter/ApplicantStatusFilter.tsx`
  - `client/src/services/applicationService.ts`
- **Expected outcomes:**
  - Recruiters managing multiple listings can isolate candidates for a single opening in one click.
- **Acceptance criteria:**
  - Selecting "Backend Developer Intern" filters the list to show only applicants for that position.
- **Tests:**
  - Component test asserting job dropdown selection triggers service call with `jobId`.

#### Commit REC-09: Candidate Full Profile Slide-Over Drawer

- **Suggested commit message:** `feat(recruiter): create comprehensive candidate profile drawer with verified skills and embedded resume`
- **Responsibilities:**
  - Build `client/src/components/recruiter/CandidateProfileDrawer.tsx`.
  - When clicking a candidate card in `ApplicantsList.tsx`, open the drawer.
  - Display full candidate academic details:
    - College, Branch, CGPA, Semester, Location.
    - Verified assessment badges (`React ✔ Verified`).
    - Projects list and Achievements.
    - Coding profile links (GitHub, LeetCode, Codeforces, Portfolio).
    - Embedded PDF resume viewer iframe with download action.
- **Files/Modules Affected:**
  - `client/src/components/recruiter/CandidateProfileDrawer.tsx` (new)
  - `client/src/components/recruiter/ApplicantCard.tsx`
  - `client/src/pages/recruiter/ApplicantsList.tsx`
- **Expected outcomes:**
  - Recruiters can thoroughly evaluate a candidate's complete portfolio directly within the application.
- **Acceptance criteria:**
  - Clicking an applicant card opens the drawer displaying the student's verified skills, academic details, and resume.
- **Tests:**
  - Component test verifying drawer opens on card click and displays student data.

#### Commit REC-10: Bulk Applicant Actions (Shortlist, Interview, Reject)

- **Suggested commit message:** `feat(recruiter): implement bulk selection and batch status updates for applicants`
- **Responsibilities:**
  - Add backend route: `PATCH /api/recruiter/applications/bulk-status`.
  - Accept `{ applicationIds: string[], status: RecruiterApplicationStatus }`.
  - Verify recruiter ownership for all specified application IDs.
  - Execute batch `Application.updateMany()` and dispatch corresponding student notifications.
  - Add selection checkboxes to `ApplicantCard.tsx` and a floating batch action bar in `ApplicantsList.tsx`.
- **Files/Modules Affected:**
  - `server/src/routes/recruiter.routes.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/services/recruiter-applicant.service.ts`
  - `client/src/pages/recruiter/ApplicantsList.tsx`
  - `client/src/components/recruiter/ApplicantCard.tsx`
- **Expected outcomes:**
  - Saves recruiters significant time when screening large applicant volumes.
- **Acceptance criteria:**
  - Selecting 5 candidates and clicking "Bulk Shortlist" updates all 5 statuses simultaneously and notifies students.
- **Tests:**
  - Integration test for `PATCH /api/recruiter/applications/bulk-status` asserting ownership check and bulk updates.

---

### Phase 4: Authentic Candidate Matching & Transparent Scoring

**Objective:** Eradicate fake bitwise random scores and implement measured, multi-dimensional candidate evaluation.  
**Current state:** `stableMatchBreakdown` synthesizes fake experience and education match percentages using bit-shifting string hashes.  
**Target state:** Genuine measured matching based on verified skills, academic eligibility, and project keyword relevance.  
**Dependencies:** Phase 3, `STU-09` (standardized match engine).

#### Commit REC-11: Eliminate Fake Bitwise Jitter & Build Authentic Multi-Dimensional Evaluation

- **Suggested commit message:** `refactor(match): eradicate synthetic bitwise jitter and compute authentic multi-dimensional candidate scores`
- **Responsibilities:**
  - Permanently remove `stableMatchBreakdown` from `server/src/utils/match-score.utils.ts`.
  - In `server/src/services/recruiter-applicant.service.ts`, compute authentic scores:
    - **Skill Match Score:** Overlap of student skills vs. job required skills, with assessment-verified skills weighted $1.2\times$.
    - **Education Match Score:** Evaluated based on student CGPA vs. job minimum CGPA and student branch matching job requirements.
    - **Project & Experience Match Score:** Keyword token density between candidate project descriptions/experience summary and job description.
- **Files/Modules Affected:**
  - `server/src/utils/match-score.utils.ts`
  - `server/src/services/recruiter-applicant.service.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
- **Expected outcomes:**
  - Every percentage displayed on the recruiter dashboard reflects genuine candidate data rather than synthetic noise.
- **Acceptance criteria:**
  - A candidate with no projects and no education fields receives 0% for experience and education match, rather than a fake 73% or 80%.
- **Tests:**
  - Unit tests asserting accurate multi-dimensional score calculation against various student profile configurations.

#### Commit REC-12: Transparent Match Breakdown & Skill-Fit Explanation Modal

- **Suggested commit message:** `feat(recruiter): build explainable match dialog showing matched, missing, and verified skills`
- **Responsibilities:**
  - Update `client/src/components/recruiter/ApplicantMatchStats.tsx`:
    - Make stat chips clickable to open a `MatchExplanationDialog`.
  - In the dialog, display:
    - **Matched Skills:** Chips with checkmarks (highlighting verified competencies in green).
    - **Missing Skills:** Missing requirements highlighted in amber/red.
    - **Academic Qualification Check:** Displays student CGPA vs. minimum threshold.
- **Files/Modules Affected:**
  - `client/src/components/recruiter/ApplicantMatchStats.tsx`
  - `client/src/components/recruiter/MatchExplanationDialog.tsx` (new)
- **Expected outcomes:**
  - Recruiters understand exactly why a candidate received a given score and can make informed hiring decisions.
- **Acceptance criteria:**
  - Clicking "Skill Match 80%" opens the modal showing 4 matched skills and 1 missing skill.
- **Tests:**
  - Component test for `MatchExplanationDialog` verifying chip rendering.

---

### Phase 5: Interview Scheduling & Candidate Communication Workflow

**Objective:** Build an end-to-end interview invitation scheduler connecting recruiters and candidates.  
**Current state:** Moving a candidate to "Interview" changes a status string but provides no date, time, or meeting link.  
**Target state:** Interactive interview scheduler with Google Meet link, scheduled time, candidate notification, and calendar invite.  
**Dependencies:** Phase 3, `FOUND-10` (notification infrastructure).

#### Commit REC-13: Interview Scheduling Data Model & Backend API

- **Suggested commit message:** `feat(recruiter): implement interview scheduling schema and automated candidate notification`
- **Responsibilities:**
  - Add `interviewDetails` subdocument to `Application` schema:
    - `scheduledAt: Date`
    - `durationMinutes: number`
    - `meetingType: "google_meet" | "zoom" | "in_person" | "phone"`
    - `meetingUrl: string | null`
    - `notesToCandidate: string | null`
  - Add backend route: `POST /api/recruiter/applications/:applicationId/schedule-interview`.
  - Trigger high-priority notification to student (`type: "interview_scheduled"`) containing meeting link and scheduled time.
- **Files/Modules Affected:**
  - `server/src/models/application.model.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/services/recruiter-applicant.service.ts`
  - `server/src/validators/recruiter.validator.ts`
- **Expected outcomes:**
  - Formal interview coordination directly within the platform.
- **Acceptance criteria:**
  - Scheduling an interview sets status to `Interview`, stores meeting URL, and creates a student alert.
- **Tests:**
  - Integration test for interview scheduling asserting database persistence and notification creation.

#### Commit REC-14: Interview Scheduling Dialog & Status Integration UI

- **Suggested commit message:** `feat(recruiter): build interview scheduler dialog with date-time picker and meeting url input`
- **Responsibilities:**
  - In `client/src/components/recruiter/ApplicantCard.tsx` and `ApplicantStatusSelect.tsx`:
    - When recruiter selects status `Interview`, open `ScheduleInterviewDialog`.
    - Form fields: Interview Date, Time, Duration (e.g. 30 min, 45 min, 60 min), Meeting URL, Instructions.
  - Render an "Interview Scheduled: [Date] [Time]" badge on the candidate card with direct link to launch meeting.
- **Files/Modules Affected:**
  - `client/src/components/recruiter/ScheduleInterviewDialog.tsx` (new)
  - `client/src/components/recruiter/ApplicantCard.tsx`
  - `client/src/components/recruiter/ApplicantStatusSelect.tsx`
  - `client/src/services/applicationService.ts`
- **Expected outcomes:**
  - Smooth scheduling interaction without leaving the applicant review flow.
- **Acceptance criteria:**
  - Submitting interview details updates the card badge and sends the data to the backend.
- **Tests:**
  - Component test for `ScheduleInterviewDialog` verifying form validation and API dispatch.

---

### Phase 6: Recruitment Analytics & Pipeline Reporting

**Objective:** Replace hardcoded strings with real time-series metrics, hiring funnel conversion, and CSV data export.  
**Current state:** Trends are static strings (`+15 this week`); analytics limited to a single status pie chart.  
**Target state:** Live funnel conversion chart, dynamic 7-day trend calculations, and exportable candidate reports.  
**Dependencies:** Phase 1, Phase 3.

#### Commit REC-15: Hiring Funnel Analytics & Live Application Trends API

- **Suggested commit message:** `feat(analytics): calculate live hiring funnel conversion rates and 7-day application trends`
- **Responsibilities:**
  - Upgrade `server/src/services/recruiter-dashboard.service.ts`:
    - Calculate live 7-day application delta: compare applications received in the last 7 days vs. previous 7-day period.
    - Calculate funnel stages: Total Applicants $\rightarrow$ Shortlisted ($\%$) $\rightarrow$ Interviewed ($\%$) $\rightarrow$ Offered ($\%$).
    - Calculate per-job breakdown: top 5 listings by applicant volume.
  - Return `{ recruiter, statusBreakdown, funnel, trends, topJobs }` from `GET /api/recruiter/dashboard`.
- **Files/Modules Affected:**
  - `server/src/services/recruiter-dashboard.service.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
- **Expected outcomes:**
  - Accurate, real-time recruiting business intelligence for decision makers.
- **Acceptance criteria:**
  - Dashboard reports actual percentage conversion through each recruitment phase based on live database records.
- **Tests:**
  - Unit test for `recruiterDashboardService.getDashboard` validating aggregation mathematics.

#### Commit REC-16: Recruiter Overview Dashboard Overhaul & Funnel Visualization

- **Suggested commit message:** `feat(recruiter): overhaul recruiter dashboard with funnel chart, live trend badges, and job breakdown`
- **Responsibilities:**
  - Refactor `client/src/pages/recruiter/Overview.tsx`:
    - Replace hardcoded trend text with dynamic values from API (e.g. `"+12% vs last week"`).
    - Add a `HiringFunnelChart` component using Recharts showing stage drop-off.
    - Add a "Top Performing Listings" table with direct links to applicant pools.
- **Files/Modules Affected:**
  - `client/src/pages/recruiter/Overview.tsx`
  - `client/src/components/recruiter/HiringFunnelChart.tsx` (new)
  - `client/src/types/recruiter.types.ts`
- **Expected outcomes:**
  - Executive-level dashboard providing recruiters with immediate visibility into pipeline health.
- **Acceptance criteria:**
  - Funnel bars accurately render candidate counts for each hiring stage.
- **Tests:**
  - Component test for `Overview` verifying chart rendering on data load.

#### Commit REC-17: Export Candidate Pool to CSV / Spreadsheet

- **Suggested commit message:** `feat(recruiter): add applicant pool csv export with skill match and academic data`
- **Responsibilities:**
  - Add backend route: `GET /api/recruiter/applicants/export`.
  - Accept optional `jobId` and `status` query parameters.
  - Generate CSV stream containing columns:
    `Candidate Name`, `Email`, `Job Title`, `Status`, `Match Score`, `Skill Match`, `CGPA`, `College`, `Applied Date`, `Resume Link`.
  - Add "Export to CSV" button in `ApplicantsList.tsx`.
- **Files/Modules Affected:**
  - `server/src/routes/recruiter.routes.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
  - `server/src/services/recruiter-applicant.service.ts`
  - `client/src/pages/recruiter/ApplicantsList.tsx`
- **Expected outcomes:**
  - Recruiters can export applicant batches for team hiring meetings and external records.
- **Acceptance criteria:**
  - Clicking "Export to CSV" triggers a browser file download of the filtered applicant list.
- **Tests:**
  - Integration test for `GET /api/recruiter/applicants/export` validating CSV content type and headers.

---

### Phase 7: Recruiter Trust, Verification & Audit Logging

**Objective:** Enforce company authenticity and maintain a permanent audit log of all candidate status decisions.  
**Current state:** No audit trail; any user registered with recruiter role can post unverified listings.  
**Target state:** Verified recruiter badges and full audit history for all candidate evaluations.  
**Dependencies:** Phase 1, `FOUND-04` (centralized error/auth).

#### Commit REC-18: Candidate Evaluation Audit Trail & Decision Logging

- **Suggested commit message:** `feat(audit): implement decision audit log for recruiter applicant status modifications`
- **Responsibilities:**
  - Create `server/src/models/recruiter-audit.model.ts`:
    - Fields: `recruiterId`, `applicationId`, `studentId`, `previousStatus`, `newStatus`, `notes`, `ipAddress`, `timestamp`.
  - In `updateApplicationStatus`, record an audit entry on every status transition.
  - Expose audit history in `CandidateProfileDrawer.tsx` so hiring teams can see who modified a candidate's status and when.
- **Files/Modules Affected:**
  - `server/src/models/recruiter-audit.model.ts` (new)
  - `server/src/services/recruiter-applicant.service.ts`
  - `client/src/components/recruiter/CandidateProfileDrawer.tsx`
- **Expected outcomes:**
  - Complete compliance and accountability for hiring pipeline changes.
- **Acceptance criteria:**
  - Advancing a candidate creates an immutable audit record containing recruiter ID and timestamp.
- **Tests:**
  - Integration test verifying audit entry creation upon status update.

---

### Phase 8: AI-Enhanced Candidate Discovery

**Objective:** Integrate semantic AI-powered matching to replace synthetic scores, and surface real-time market skill demand insights for recruiters.  
**Current state:** Candidate scores are entirely synthetic (bitwise jitter); recruiter dashboard has no market intelligence.  
**Target state:** Genuine semantic match scores via AI microservice; market skill demand panel on recruiter overview.  
**Dependencies:** Phase 4 (REC-11), `AI-04` (candidate-job matching endpoint), `AI-03` (market skill analysis), `STU-09`.

#### Commit REC-19: Semantic AI Candidate-Job Matching Integration

- **Commit ID:** `REC-19`
- **Message:** `feat(recruiter): integrate semantic ai matching scores to replace synthetic candidate scores`
- **Priority:** P0
- **Responsibilities:**
  - In `server/src/services/recruiter-applicant.service.ts`, replace calls to `stableMatchBreakdown` with calls to AI service (`POST /ai/match-candidate` via `ai-client.service.ts`)
  - Cache AI match results in MongoDB for 24 hours (avoid repeated calls per applicant)
  - Add `semanticMatchScore` and `matchExplanation` fields to Application response
  - Update `ApplicantMatchStats.tsx` to show semantic score alongside exact skill score
  - Graceful fallback: if AI service unavailable, use STU-09 exact match algorithm
- **Files:**
  - `server/src/services/recruiter-applicant.service.ts`
  - `server/src/services/ai-client.service.ts`
  - `client/src/components/recruiter/ApplicantMatchStats.tsx`
  - `client/src/components/recruiter/SemanticMatchBadge.tsx` (new)
- **Dependencies:** `AI-04`, `REC-11`, `STU-09`
- **Expected outcomes:** Recruiters see genuine AI-powered match scores based on semantic understanding of profiles and job descriptions
- **Acceptance Criteria:** Match score for a React developer against a React job is semantically computed (>80%); against an unrelated job (<30%); scores persist across page reloads
- **Tests:** Integration test for AI score caching; fallback test when AI service is down

#### Commit REC-20: Recruiter AI Analytics — Skill Demand Insights

- **Commit ID:** `REC-20`
- **Message:** `feat(recruiter): add market skill demand insights panel to recruiter dashboard`
- **Priority:** P1
- **Responsibilities:**
  - Add a new "Market Insights" panel to `client/src/pages/recruiter/Overview.tsx`
  - Call `GET /api/ai/market-skills?domain=` (proxied from AI-03) to get top in-demand skills
  - Display: Top 10 skills currently demanded in the market, trend arrows (up/down)
  - Add "Skill Demand vs Your Job Requirements" comparison showing which of recruiter's required skills align with market trends
  - Help recruiters refine job requirements to attract more qualified candidates
- **Files:**
  - `client/src/pages/recruiter/Overview.tsx`
  - `client/src/components/recruiter/MarketInsightsPanel.tsx` (new)
  - `server/src/routes/recruiter.routes.ts`
  - `server/src/controllers/recruiter-portal.controller.ts`
- **Dependencies:** `AI-03`, `REC-15`, `AI-09`
- **Expected outcomes:** Recruiters can align their job requirements with real market skill demand data
- **Acceptance Criteria:** Insights panel shows top 10 market skills with demand scores; skill overlap with recruiter's active jobs is highlighted
- **Tests:** Component test for MarketInsightsPanel; API integration test

---

## 7. Engineering Standards & Quality Checklist

Every recruiter module implementation must satisfy these engineering standards:

1. **Strict Ownership Verification:** Every operation on jobs, applicants, and notes must assert `Job.recruiterId.toString() === req.user.userId`. Never trust client-supplied recruiter IDs.
2. **Aggregated Database Queries:** Replace N+1 queries with single-pass MongoDB `$facet` or `$lookup` aggregations.
3. **Data Protection:** Resumes and applicant contact details must never be cached on unauthenticated public CDN endpoints.
4. **Input Validation:** All listing creation, editing, and scheduling inputs must pass strict Zod validation schemas.
5. **State Machine Integrity:** Status updates must strictly adhere to the transition matrix defined in Section 5.2.
6. **Automated Test Coverage:**
   - Business services: $\ge 85\%$ unit test coverage via Vitest.
   - API endpoints: Integration tests verifying status code outputs (`200`, `400`, `401`, `403`, `404`).

---

## 8. Summary of Recruiter Commits

| Commit ID | Title | Phase | Risk | Primary Files |
| --- | --- | --- | --- | --- |
| `REC-01` | Remove Listing Slicing & Add Server Pagination | Phase 1 | Medium | `MyListings.tsx`, `recruiter-job.service.ts` |
| `REC-02` | Fix Resume URL Origin in Applicant Cards | Phase 1 | Low | `ApplicantCard.tsx`, `url.utils.ts` |
| `REC-03` | Wire Company Settings Form to Live API | Phase 1 | Low | `RecruiterSettings.tsx`, `recruiterPortal.service.ts` |
| `REC-04` | Internship Lifecycle & Eligibility Schema | Phase 2 | Medium | `job.model.ts`, `recruiter.validator.ts` |
| `REC-05` | Post & Edit Form Deadline and Draft Support | Phase 2 | Low | `PostInternshipForm.tsx` |
| `REC-06` | Internship Deletion & Safe Archive | Phase 2 | Medium | `recruiter-job.service.ts`, `ListingCard.tsx` |
| `REC-07` | Job-Specific Applicant Filtering & Search API | Phase 3 | Medium | `recruiter-applicant.service.ts` |
| `REC-08` | Applicant Management Filter Bar UI | Phase 3 | Low | `ApplicantsList.tsx`, `ApplicantStatusFilter.tsx` |
| `REC-09` | Candidate Full Profile Slide-Over Drawer | Phase 3 | Medium | `CandidateProfileDrawer.tsx`, `ApplicantCard.tsx` |
| `REC-10` | Bulk Applicant Status Actions | Phase 3 | Medium | `recruiter-applicant.service.ts`, `ApplicantsList.tsx` |
| `REC-11` | Authentic Multi-Dimensional Matching Engine | Phase 4 | High | `match-score.utils.ts`, `recruiter-applicant.service.ts` |
| `REC-12` | Transparent Match Explanation Dialog | Phase 4 | Low | `ApplicantMatchStats.tsx`, `MatchExplanationDialog.tsx` |
| `REC-13` | Interview Scheduling Backend & Alerts | Phase 5 | Medium | `application.model.ts`, `recruiter-applicant.service.ts` |
| `REC-14` | Interview Scheduling Dialog UI | Phase 5 | Low | `ScheduleInterviewDialog.tsx`, `ApplicantCard.tsx` |
| `REC-15` | Live Funnel Analytics & 7-Day Trend API | Phase 6 | Medium | `recruiter-dashboard.service.ts` |
| `REC-16` | Dashboard Overview Overhaul & Funnel Chart | Phase 6 | Low | `Overview.tsx`, `HiringFunnelChart.tsx` |
| `REC-17` | Export Candidate Pool to CSV | Phase 6 | Low | `recruiter-applicant.service.ts`, `ApplicantsList.tsx` |
| `REC-18` | Candidate Evaluation Audit Trail Logging | Phase 7 | Low | `recruiter-audit.model.ts`, `CandidateProfileDrawer.tsx` |
| `REC-19` | Semantic AI Candidate-Job Matching Integration | Phase 8 | High | `recruiter-applicant.service.ts`, `ai-client.service.ts`, `SemanticMatchBadge.tsx` |
| `REC-20` | Recruiter AI Analytics — Skill Demand Insights | Phase 8 | Medium | `Overview.tsx`, `MarketInsightsPanel.tsx` |
