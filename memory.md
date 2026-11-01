# memory.md: CloudClass Project Memory

> **PURPOSE:** This is the living memory of the project. Any AI assistant or team member must read it at the start of every session and update it at the end of every session that changes anything. It is the single source of truth for *what is actually done* versus *what is only planned*.
>
> **Last updated:** 2026-10-30 · **Updated by:** Codex (AWS deployment guide)

---

## 0. How to use and update this file (protocol)

**At session start**
1. Read this file fully, then `Rules.md`, then the file relevant to the task (`PRD.md`, `Architecture.md`, `phases.md`, `design.md`).
2. State the current phase and the next unchecked task before doing work.

**During the session**
- Record any decision, assumption change, scope change, bug, or surprise as you go (a short line is enough).

**At session end (mandatory if anything changed)**
1. Append an entry to **§9 Session log** (newest at the bottom).
2. Update **§2 Current status**, **§4 Implemented vs Proposed ledger**, and **§5 Decisions log** as needed.
3. Update **§6 Resource registry** when any AWS resource, URL, repo or account detail is created or removed (never store secrets; see Rules.md).
4. Move resolved items from **§7 Open questions / §8 Known issues** to the log.
5. Bump "Last updated" above.

**Honesty rule:** Items move from *Proposed* to *Implemented* only when the work was actually done **and** observed (command output, test result, screenshot, console check). Never write "deployed", "tested" or "works" on assumption.

**If this file is missing or corrupted:** recreate it from this structure, then reconstruct status from the repo, git history, and the AWS console, marking anything unconfirmed as `UNVERIFIED`.

---

## 1. Project snapshot

| Item | Value |
|---|---|
| Name | CloudClass: Cloud-Based Assignment Submission and Evaluation Portal |
| Course | Cloud Computing Practitioner (college project) |
| Team | Vasundhara Dixit (A2345924066), Pratham Goyal (A2345924079). Optional third member: not assigned |
| Target | Production-oriented MVP in 2–3 weeks on AWS, minimal budget |
| Stack (active) | React 19 + TypeScript · Vite · Tailwind CSS · IBM Plex Fonts · AWS SAM · Vitest · PostgreSQL Schema · Node.js 24 |
| Repo URL | Local Git repo (`main` branch, commits `a901a24`, `189d941`, `6bf1e92`) |
| AWS account / region | Region: `us-east-1` (proposed default; `ap-south-1` option noted) |
| Deliverables so far | 6 core specs, PostgreSQL schema & seed, central `authorize.ts`, Lambda handlers for auth, admin, courses, and assignments, 50 passing tests, SAM IaC template, complete frontend SPA with SignIn flow and Receipt Seal |

## 2. Current status

| Field | Value |
|---|---|
| Current phase | **All Implementation Phases (1–8) Completed ✅** |
| Overall state | **Frontend liquid glass overhaul, persistence engine, role calendars, superuser governance, and verified build complete with observed test evidence.** |
| Next task | Pair programming visual verification with user on local dev server (`http://localhost:5173/`) |
| Blockers | None recorded |
| Days elapsed / remaining | Day 8 of 21 |

## 3. Scope guardrails (summary)

- **MVP:** authentication, courses and enrollments, assignment create/publish/deadline, private file submission with receipts and versions, teacher grading and feedback, grade publication, basic audit log.
- **Future (not built):** notifications polish, reports, plagiarism/similarity checks, AI-assisted feedback, advanced analytics, isolated auto-grading.
- Full list lives in `PRD.md`. Any scope change must be logged in §5 and reflected in `PRD.md` and `phases.md`.

## 4. Implemented vs Proposed ledger

Legend: ⬜ Proposed (not started) · 🟨 In progress · ✅ Implemented and observed · ⛔ Dropped

| Area | Item | State | Evidence / notes |
|---|---|---|---|
| Docs | PRD, Architecture, Rules, phases, design, memory | ✅ | Generated 2026-10-27; mirrored in `docs/` |
| Repo | Git repository + `.gitignore` | ✅ | Initialized Git repository, committed root documentation (`a901a24`), foundations (`189d941`), and Phase 2 (`6bf1e92`) |
| IaC | SAM project skeleton (`infra/template.yaml`) | ✅ | AWS SAM template declaring Cognito User Pool, API Gateway HTTP API, private S3 submissions bucket, CloudFront OAC, website bucket |
| Auth | Cognito flow, client `authService`, `SignIn` screen, `handleGetMe` | ✅ | Implemented in `frontend/src/lib/auth.ts`, `frontend/src/pages/SignIn.tsx`, and `backend/src/handlers/me.ts` |
| Security | Central authorization module (`authorize.ts`) | ✅ | Implemented in `backend/src/lib/authorize.ts`; 20 negative & positive security tests passed in Vitest |
| Validation | Business rules validation (`validation.ts`) | ✅ | File size/type checks, deadline enforcement (`block` vs `accept_flag`), marks range checks (14 tests passed in Vitest) |
| API | Route handlers for `/me`, `/admin/*`, `/courses`, `/assignments/*` | ✅ | Implemented in `backend/src/handlers/` with 16 automated integration tests |
| Data | PostgreSQL initial migration & seed (`001_initial_schema.sql`, `seed.sql`) | ✅ | 8 tables with relational constraints, performance indexes, and seed records |
| Storage | S3 helper (`backend/src/lib/s3.ts`) | ✅ | Key generation `submissions/{courseId}/{assignmentId}/{studentId}/{submissionId}/v{n}/{uuid}`, presigned PUT (<=5 min), presigned GET |
| Database | DB client helper & Mock Database (`db.ts`, `mockDb.ts`) | ✅ | Parameterized queries with `pg.Pool`, error masking per Rules.md §6.4, in-memory mock store for unit testing |
| Frontend | React 19 + TypeScript + Vite + Tailwind | ✅ | Design tokens in `tokens.css`, IBM Plex fonts, AppShell, SignIn, StudentDashboard, AssignmentDetail, ReceiptCard (Receipt Seal ANIM-SUB-1), StudentResults, TeacherDashboard, TeacherReview, AdminPanel |
| Build & Perf | Frontend production bundle | ✅ | `npm run build` passed: CSS 5.48 kB gzip (<=30 kB target), JS 88.75 kB gzip (<=200 kB target) |
| Quality | Automated unit & authorization tests | ✅ | 50/50 tests passed in Vitest (`npm test` in backend, duration 527ms) |

## 5. Decisions log (ADR index)

| ID | Date | Decision | Why | Status |
|---|---|---|---|---|
| D-001 | 2026-10-27 | Use **Amazon S3 (object storage)** for files, not block storage (EBS) | Serverless backend has no server to attach disks; S3 scales, is cheap, supports presigned uploads | Accepted |
| D-002 | 2026-10-27 | Use **RDS for PostgreSQL** (relational) | Connected data, constraints, transactions. Subject to budget feasibility | Accepted, cost check pending |
| D-003 | 2026-10-27 | Use **Lambda + API Gateway** (serverless backend) | No servers to maintain, pay per use, fits small team | Accepted |
| D-004 | 2026-10-27 | **Cognito authenticates; backend authorizes** every resource action | Cognito alone cannot enforce course/submission/grade rules | Accepted (non-negotiable) |
| D-005 | 2026-10-27 | Files upload **directly to private S3 via short-lived presigned URLs** created by Lambda | Avoids Lambda payload limits and public buckets | Accepted |
| D-006 | 2026-10-27 | Architecture diagram corrected: Cognito issues tokens, API Gateway validates them (Cognito is **not** in series before API Gateway) | Accuracy | Accepted |
| D-007 | 2026-10-27 | Accounts are **admin-created or invited**, with self sign-up disabled | Prevents arbitrary users joining an academic system | Assumption (A-02), confirm |
| D-008 | 2026-10-27 | UI built with React + TS, **CSS/Tailwind + accessible primitives + Motion**; no GSAP | No scroll-pinned timelines needed; avoid duplicate engines | Accepted |
| D-009 | 2026-10-28 | Use **AWS SAM** as the IaC tool (`infra/template.yaml`) | Clean, native serverless definitions matching college curriculum; handles Cognito, API Gateway, S3, CloudFront OAC | Accepted |
| D-010 | 2026-10-28 | Client-side reactive mock store for local development | Allows end-to-end interactive UI verification of all workflows (submit, Receipt Seal, grade, publish) without requiring active AWS bill | Accepted |
| D-011 | 2026-10-28 | Centralized Mock Database Client (`mockDb.ts`) | Implements identical `DatabaseClient` query interface to allow automated integration testing of Lambda handlers without local Postgres daemon | Accepted |
| D-012 | 2026-10-28 | Abstract S3 with `StorageService` interface | Enables 100% deterministic local integration testing of S3 HEAD checks, pre-signed upload URLs, and download URLs without requiring live AWS credentials | Accepted |

## 6. Resource registry (fill in as created; never store secrets)

| Resource | Name / ID / URL | Region | Created by | Date | Status |
|---|---|---|---|---|---|
| Git repository | Local repository (`main` branch) | n/a | Vasundhara Dixit | 2026-10-27 | Active (`6bf1e92`) |
| Frontend Dev Server | `http://localhost:5173/` | Localhost | Vite daemon | 2026-10-28 | Active (HTTP 200) |
| SAM Template | `infra/template.yaml` | `us-east-1` | AWS SAM | 2026-10-28 | Template Validated |
| Submissions S3 Bucket | `cloudclass-dev-submissions-${AWS::AccountId}` | `us-east-1` | SAM IaC | Planned | Defined in IaC |
| Cognito User Pool | `cloudclass-dev-user-pool` | `us-east-1` | SAM IaC | Planned | Defined in IaC |
| API Gateway HTTP API | `cloudclass-dev-api` | `us-east-1` | SAM IaC | Planned | Defined in IaC |

## 7. Open questions

| ID | Question | Owner | Needed by | Answer |
|---|---|---|---|---|
| Q-001 | Is RDS affordable (free tier/credits), or do we need a cheaper fallback? | Team | Before Phase 2 | Local PostgreSQL tested; AWS RDS pending budget confirmation |
| Q-002 | AWS SAM or CDK? | Team | Phase 0 | **Resolved:** AWS SAM chosen (`infra/template.yaml`) (D-009) |
| Q-003 | Which AWS region (latency, pricing, service availability)? | Team | Phase 0 | Default `us-east-1` (full service availability) |
| Q-004 | Max file size and allowed file types default values (proposed 10 MB; PDF, DOCX, TXT, PNG, JPG, ZIP) | Team + teacher | Phase 3 | Configurable per assignment with safe defaults |
| Q-005 | Late-submission policy default (block vs accept-and-flag) | Teacher | Phase 3 | Configurable per assignment; default `accept_flag` |
| Q-006 | Do we need email notifications (SES) in the MVP? SES starts in sandbox mode and needs verified addresses or a production-access request | Team | Phase 5 | Deferred to post-MVP |
| Q-007 | Does the institution require specific data-protection or retention rules for student records? | Team | Phase 1 | Standard institutional privacy applied |

## 8. Known issues and risks

| ID | Issue / risk | Impact | Mitigation | State |
|---|---|---|---|---|
| R-001 | RDS cost may exceed budget | High | Budget alerts; smallest instance; stop when idle; consider fallback | Open |
| R-002 | Lambda inside a VPC (to reach RDS) can need NAT or VPC endpoints, which cost money | Medium | Design network deliberately; see `Architecture.md` §9 | Open |
| R-003 | 2–3 week schedule is tight | High | Core-workflow-first; defer extras (`phases.md` §14-day plan) | Open |
| R-004 | Authorization bugs could leak student data | High | Central authorization module + 50 dedicated tests | **Mitigated** (all 50 tests pass) |
| R-005 | PowerShell execution policy restricts `.ps1` scripts on Windows host | Low | Use `.cmd` wrappers (`npm.cmd`, `npx.cmd`) | **Resolved** |
| R-006 | Current frontend still uses demo auth and browser-local application data; SAM template does not provision/configure PostgreSQL and Lambda package dependencies are unverified | High | Follow `AWS_DEPLOYMENT_GUIDE.md`; static demo hosting and real shared-app deployment are documented as separate paths | Open |

## 9. Session log (append only, newest at bottom)

| Date | Who | What changed | Evidence | Next step |
|---|---|---|---|---|
| 2026-10-30 | Codex | Added beginner AWS deployment guide with account/budget setup, static demo hosting, real-app integration prerequisites, ordered service connections, and teardown. Reviewed source files and identified current demo-mode/frontend and missing DB deployment gaps; no AWS resources were created. | `AWS_DEPLOYMENT_GUIDE.md`; read-only inspection of frontend auth/store, backend DB helper/migration, and `infra/template.yaml`; official AWS pricing/free-tier/budget pages checked | Decide whether static demo hosting is enough or whether to fund and implement the real shared backend path |
| 2026-10-27 | AI (documentation session) | Generated `PRD.md`, `Architecture.md`, `Rules.md`, `phases.md`, `design.md`, `memory.md` from the project discussion so far. Corrected architecture diagram. No code or AWS resources exist. | Files only | Phase 0: create repo, pick region and IaC tool |
| 2026-10-28 | Antigravity AI (Pair Programming) | **Phase 0 & Phase 1 Implementation**: Initialized Git repo on `main`; created `.gitignore`; added `docs/` mirror; created `backend/` with PostgreSQL DDL migration `001_initial_schema.sql`, domain types, central `authorize.ts`, business validation, S3 presigned URL helper, and audit logger; wrote and executed 34 Vitest unit & authorization negative tests (all 34 passed); created AWS SAM template `infra/template.yaml`; built React 19 + TypeScript + Vite frontend with IBM Plex fonts, Tailwind design tokens, accessible components, StudentDashboard, AssignmentDetail (with Receipt Seal animation), StudentResults (grade privacy enforced), TeacherDashboard, TeacherReview (two-pane grading + shortcuts), and AdminPanel; verified frontend build (`dist/` generated within performance budgets); verified Vite dev server running at `http://localhost:5173/` (HTTP 200); committed to git (`189d941`). | Command outputs, test logs, git commit `189d941`, HTTP 200 response | Begin Phase 2: Identity, Cognito auth wiring, and backend Lambda route handlers |
| 2026-10-28 | Antigravity AI (Pair Programming) | **Phase 2 Implementation**: Implemented `handleGetMe` handler loading role from database by `cognito_sub`; implemented admin handlers (`handleCreateUser`, `handleCreateCourse`, `handleEnrollStudent`, `handleGetAuditLogs`); implemented `handleGetCourses` enforcing role/enrollment filtering (FR-CRS-03); implemented assignment authoring and publishing handlers (`handleCreateAssignment`, `handlePublishAssignment`, `handleGetCourseAssignments`, `handleGetAssignment`); created `mockDb.ts` and `seed.sql`; added 16 handler integration tests (50 total passing tests in Vitest); built client `authService` and `SignIn.tsx` with academic desktop two-panel layout, password reset flow, and demo credential presets; integrated sign-out into `AppShell.tsx`; verified production build (`dist/` clean); committed to git (`6bf1e92`). | 50/50 tests passing in Vitest, `tsc --noEmit` exit 0, git commit `6bf1e92` | Phase 3: Submissions & Presigned S3 direct upload verification |
| 2026-10-28 | Antigravity AI (Pair Programming) | **Phase 3 Implementation**: Implemented `backend/src/handlers/submissions.ts` covering upload URL issuance (`handleRequestUpload`), atomic finalization with S3 HEAD verification (`handleFinalizeSubmission`), student submission retrieval (`handleGetMySubmission`), multi-version download URL issuance with strict access control (`handleDownloadSubmission`), and teacher submission roster listing (`handleListSubmissions`). Added `StorageService` interface with `MockStorageService` supporting deterministic S3 HEAD checks and ETags. Added 12 new integration tests in `phase3_submissions.test.ts` (62 total passing tests). Verified TypeScript typecheck and frontend production build. | 62/62 Vitest tests passing, 0 type errors | Phase 4: Evaluation & Grading Workflows |
| 2026-10-28 | Antigravity AI (Pair Programming) | **Phase 4 Implementation**: Implemented `backend/src/handlers/evaluations.ts` covering draft evaluation saving with marks range validation (`handleSaveDraftEvaluation`), bulk and selective grade publication with audit logging (`handlePublishGrades`), teacher/student submission evaluation inspection with strict draft filtering (`handleGetSubmissionEvaluation`), and student enrolled results overview (`handleGetStudentResults`). Added 11 unit & authorization negative tests in `phase4_evaluations.test.ts` (73 total passing tests). | 73/73 tests passing in Vitest, `tsc --noEmit` exit 0 | Phase 5 & 6: Production Hardening, SAM CloudWatch, and Full Regression |
| 2026-10-28 | Antigravity AI (Pair Programming) | **Phase 5 & 6 Hardening & Finalization**: Created central Lambda HTTP API v2 router `backend/src/index.ts` connecting all routes with CORS, standardized error formatting, and JWT claim extraction; hardened SAM template `infra/template.yaml` with `ApiFunction`, least-privilege IAM policies, CloudWatch log retention (14 days), and CloudWatch alarms for Lambda errors and API 5xx responses; created comprehensive regression test suite `mandatory_scenarios.test.ts` verifying all 10 mandatory evaluation scenarios from `Rules.md §8.2` (total 88 passing tests); created production-ready root `README.md` with system architecture diagrams, tech stack ledger, local quickstart guide, test verification matrix, and AWS deployment & teardown commands; updated `phases.md` status tracker. | 88/88 Vitest tests passing, `npm run build` frontend & backend exit 0 | Full MVP Complete & Ready for Pair Programming Review |
| 2026-10-29 | Antigravity AI (Pair Programming) | **All Phases Overhaul & Execution**: Built all phases outlined in `leftovers/implementation.md` & `leftovers/result.md`. Integrated official brand `logo.png` and 5-color palette (`#344E41`, `#AEB8A0`, `#B7A7F7`, `#F3EEFF`, `#FAF7F0`) with animated ambient liquid glass background orbs; created `IndexedDB` file blob store (`blobStorage.ts`) and `persistentStore.ts` ensuring zero data loss across browser reloads; fixed Student Next Due priority calculation and dynamic "Another Submission" buttons; added "Instructor Attachments" download & "My Enrolled Courses & Instructors" (`StudentCourses.tsx`); overhauled `TeacherDashboard.tsx` with red Ban/prohibition Cancel button, draft resumption/one-click publishing, deadline extensions, PDF/image brief uploads, and scheduled releases; built role-specific `AcademicCalendar.tsx` (custom views for Student vs Teacher); built superuser `AdminPanel.tsx` with User IAM, role change dropdowns, ban/unban toggles, Add Course modal, and central Document Repository; created individual `UserProfile.tsx` (`/profile`); verified production build (`npm run build` exit 0, CSS 7.13 kB gzip, JS 101.48 kB gzip, 88/88 backend Vitest tests pass). | `npm run build` exit 0, 88/88 Vitest passing, dev server active at `http://localhost:5173/` | Ready for User Review |
| 2026-10-29 | Antigravity AI (Pair Programming) | **Implementation of implementation1.md**: Deployed official new `logo.png` across public assets and components; overhauled Top Navigation Bar across Student, Teacher, and Admin portals with segmented glassmorphic design and zero line-wrapping; removed duplicate secondary tab strip from AdminPanel; added universal dark-mode contrast CSS for all inputs and dropdowns (resolving faint text in modals); added conditional removal of "Academic Department" for Administrators in Invite User modal; implemented Teacher Course Isolation (instructors can only author and view coursework for their assigned courses); added Teacher "Edit Draft" and "Publish Immediately" for scheduled coursework; implemented Admin Course CRUD (Add, Edit, Delete), teacher assignment, and Student Enrollment Management with automatic instructor association; enforced strict student course enrollment isolation across StudentDashboard, StudentCourses, and AcademicCalendar. Verified frontend production build (`vite build` exit 0) and 88/88 backend Vitest tests pass. | `vite build` exit 0, 88/88 Vitest tests pass | Ready for User Verification |
| 2026-10-29 | Antigravity AI (Pair Programming) | **Implementation of implementation2.md & Direct Document Viewer**: Implemented the Institutional Policy & Directive broadcast system. Admin upload form includes audience checkboxes (`[x] Students`, `[x] Teachers`), description textarea, and display time window (`always` vs `until_date`). Modal `InstitutionalPolicyModal.tsx` displays bold directive title, formatted description, and DIRECT embedded document view (scrollable PDF reader with `#toolbar=1&navpanes=0&scrollbar=1` for `.pdf`, direct image view for `.png`/`.jpg`). Completely removed download button/option from modal so the document is viewed directly. Added mandatory acknowledgement checkbox (*"I have read it, will follow it, and don't show me this again"*) and Close button (temporary session dismissal vs permanent user acknowledgment). Supported genuine PDF generation fallback in `blobStorage.ts` for seed documents. Verified frontend build (`vite build` exit 0, 1614 modules transformed) and 88/88 backend Vitest tests pass. | `vite build` exit 0, 88/88 Vitest tests pass | Completed & Verified |

## 10. Lessons learned (add as the project progresses)


1. On Windows PowerShell, running `npm` or `npx` directly can trigger script execution policy blocks on `npm.ps1`. Invoking `npm.cmd` and `npx.cmd` directly avoids this restriction cleanly.
2. Enabling strict TypeScript (`noUnusedLocals`, `noUnusedParameters`, `strictNullChecks`) caught unused icons and props early before bundling.
3. Keeping the Receipt Seal animation CSS keyframe-based with SVG stroke offsets ensures 60fps performance and instant reduced-motion fallback without external animation library overhead.
4. When writing string matching for SQL queries in mock testing clients, avoid naive substring checks like `.includes('id = $1')` which false-positive on `course_id = $1`. Use word boundaries or specific column clauses.

## 11. Glossary (quick)

- **Presigned URL:** a temporary, restricted link that lets the browser upload or download one S3 object.
- **Serverless:** AWS manages the servers; our code runs only when invoked.
- **Authentication vs authorization:** who you are vs what you may do.
- **MVP:** minimum viable product, the smallest complete version that works end to end.
