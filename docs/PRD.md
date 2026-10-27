# PRD.md: Product Requirements Document

> **AI MEMORY PROTOCOL:** Read `memory.md` first at every session start. After any session that changes scope, requirements, decisions, or status, update `memory.md` (and this file if requirements changed). If `memory.md` is missing, create it per `Rules.md`. Never mark a requirement as implemented without observed evidence.

| Field | Value |
|---|---|
| Product | **CloudClass**: Cloud-Based Assignment Submission and Evaluation Portal |
| Version | 0.1 (proposal) · 2026-10-27 |
| Status | Draft, **proposed, not built** |
| Team | Vasundhara Dixit, Pratham Goyal (+ optional third member) |
| Context | College project, subject *Cloud Computing Practitioner* |

---

## 1. Overview

CloudClass is a centralized, cloud-hosted web application where **teachers publish assignments, students submit work securely, and teachers evaluate submissions and publish grades and feedback**. It replaces email and chat-app submission with one controlled system.

**Target:** a production-oriented Minimum Viable Product (MVP) in 2–3 weeks, built by 2–3 students, using free-tier-eligible services, credits, or minimal AWS spend (subject to actual eligibility and pricing).

## 2. Problem statement

- Assignment files are shared through email or messaging apps and get lost or duplicated.
- Teachers track submissions and deadlines manually.
- Evaluation and feedback are delayed.
- Marks and files become disorganized.
- No centralized, consistently enforced access control decides who may see which file or grade.

## 3. Goals and non-goals

### Goals (observable)
1. G1. A teacher can create and publish an assignment with a deadline in under 2 minutes of effort (usability target to observe in demo).
2. G2. A student can submit a permitted file and receive a confirmation receipt.
3. G3. A student can never read another student's submission or any unpublished grade (verified by automated negative tests).
4. G4. A teacher can grade, write feedback, and publish grades for their own courses only.
5. G5. Submissions are stored privately, with version history and an audit trail of important actions.
6. G6. The system is deployed on AWS through infrastructure-as-code with basic monitoring and cost alerts.

### Non-goals (MVP)
- AI-assisted feedback, plagiarism/similarity detection, advanced analytics, automated code grading, mobile native apps, LMS integrations (for example Moodle), payments, live chat, video, multi-institution tenancy, and enterprise-scale or high-availability guarantees.

## 4. Users and roles

| Role | Description | Main needs |
|---|---|---|
| **Student** | Enrolled in courses | See published assignments, upload permitted files, get a receipt, track status, see marks and feedback once published |
| **Teacher** | Manages one or more courses | Create/publish assignments, set deadlines and rules, review submissions, assign marks and feedback, publish grades |
| **Administrator** | Manages the system | Manage users and roles, courses and enrollments, view audit log |

### Permission matrix (backend-enforced)

| Action | Student | Teacher | Admin |
|---|---|---|---|
| View own profile | ✅ | ✅ | ✅ |
| Create/manage users & roles | ❌ | ❌ | ✅ |
| Create courses / assign teachers | ❌ | ❌ | ✅ |
| Manage enrollments | ❌ | ❌ | ✅ |
| View assignments of **enrolled** course | ✅ (published only) | ✅ (own courses) | ✅ |
| Create/edit/publish assignment | ❌ | ✅ (own courses) | ❌ (view only) |
| Submit file | ✅ (enrolled, before/at policy) | ❌ | ❌ |
| View own submission | ✅ | n/a | ❌ |
| View others' submissions | ❌ | ✅ (own courses) | ❌ |
| Grade / write feedback | ❌ | ✅ (own courses) | ❌ |
| Publish grades | ❌ | ✅ (own courses) | ❌ |
| View own **published** grade | ✅ | n/a | n/a |
| View audit log | ❌ | ❌ | ✅ |

## 5. Scope

### MVP (Must)
Authentication · role-based dashboards · course and enrollment management · assignment creation, publishing, deadlines · private file upload with receipts · deadline enforcement · submission status and version history · teacher grading and feedback · grade publication and student results · audit log of important actions.

### Should (if time allows)
Basic reports (counts of submitted, late, graded) · email notifications (SES, optional) · CSV export of grades.

### Future (not built; never claim as existing)
AI-assisted feedback · plagiarism/similarity detection · advanced analytics · automated code grading in an isolated environment · malware scanning of uploads.

## 6. Functional requirements

Priority uses MoSCoW (M = Must, S = Should, C = Could).

### 6.1 Authentication and accounts
| ID | Requirement | Pri |
|---|---|---|
| FR-AUTH-01 | Users sign in with email and password through Amazon Cognito | M |
| FR-AUTH-02 | Self sign-up is disabled; accounts are created or invited by an admin (assumption A-02) | M |
| FR-AUTH-03 | Users can reset a forgotten password using Cognito's flow | M |
| FR-AUTH-04 | Sessions expire; users can sign out | M |
| FR-AUTH-05 | The application's own database stores each user's role; the backend loads and enforces it on every request | M |

### 6.2 Courses and enrollment
| ID | Requirement | Pri |
|---|---|---|
| FR-CRS-01 | Admin creates courses and assigns one or more teachers | M |
| FR-CRS-02 | Admin enrolls and unenrolls students | M |
| FR-CRS-03 | Users see only courses they belong to | M |

### 6.3 Assignments
| ID | Requirement | Pri |
|---|---|---|
| FR-ASG-01 | Teacher creates an assignment draft: title, description, deadline, max marks, allowed file types, max file size | M |
| FR-ASG-02 | Teacher publishes an assignment; students see only published assignments | M |
| FR-ASG-03 | Teacher can edit a draft; after publication, deadline changes are allowed and logged, and rule changes (types/size) are restricted once submissions exist | M |
| FR-ASG-04 | Late policy per assignment: **block** after deadline, or **accept and flag as late** (default to be confirmed, Q-005) | M |
| FR-ASG-05 | Teacher can close an assignment | S |

### 6.4 Submissions
| ID | Requirement | Pri |
|---|---|---|
| FR-SUB-01 | Student requests an upload; the backend verifies enrollment, publication, deadline policy, file type and size, then returns a short-lived presigned URL | M |
| FR-SUB-02 | The browser uploads the file directly to private S3 | M |
| FR-SUB-03 | The student confirms/finalizes; the backend verifies the object exists and records the submission (and a new version) in the database | M |
| FR-SUB-04 | The student receives a receipt: submission ID, filename, size, timestamp, status (on time / late) | M |
| FR-SUB-05 | Resubmission creates a new version; all versions are retained; the latest is the one graded by default | M |
| FR-SUB-06 | Student sees status: not submitted, submitted, late, graded, grade published | M |
| FR-SUB-07 | Student can download their own submitted versions through a short-lived presigned URL | S |
| FR-SUB-08 | Invalid type, oversized file, unauthorized or past-deadline (when blocked) requests are rejected with clear messages | M |

### 6.5 Evaluation
| ID | Requirement | Pri |
|---|---|---|
| FR-EVL-01 | Teacher lists submissions for an assignment (own courses only) with status and late flags | M |
| FR-EVL-02 | Teacher downloads a submission via short-lived presigned URL | M |
| FR-EVL-03 | Teacher saves marks (0 to max marks) and written feedback as a **draft** | M |
| FR-EVL-04 | Teacher publishes grades (single or bulk); only then are they visible to students | M |
| FR-EVL-05 | Changing a published grade is allowed, creates an audit record, and keeps the previous value in history | S |

### 6.6 Student results
| ID | Requirement | Pri |
|---|---|---|
| FR-RES-01 | Students see marks and feedback only for **published** evaluations | M |
| FR-RES-02 | Unpublished evaluations return no data (not even existence of marks) | M |

### 6.7 Administration, audit, reporting, notifications
| ID | Requirement | Pri |
|---|---|---|
| FR-ADM-01 | Admin manages users and roles | M |
| FR-AUD-01 | The system records audit entries for: login-related admin actions, role changes, enrollment changes, assignment publish/edit, submission finalize, grade save/publish/change, and file download by teachers | M |
| FR-AUD-02 | Admin can view and filter the audit log | M |
| FR-RPT-01 | Basic counts per assignment: submitted, late, graded | S |
| FR-NTF-01 | Optional email on assignment publish / grade publish through SES (sandbox limits apply, Q-006) | C |

## 7. User stories and acceptance criteria

**US-1 (Teacher publishes an assignment).** *As a teacher, I want to publish an assignment with a deadline so students know what to submit.*
- Given I teach the course, when I fill the required fields and publish, then enrolled students see it and I see it as "Published".
- Given I do not teach the course, then I cannot create or publish for it (403).

**US-2 (Student submits).** *As a student, I want to upload my work and get a receipt.*
- Given I am enrolled and the assignment is open, when I upload an allowed file within the size limit, then the file is stored privately and I receive a receipt with a timestamp.
- Given the file type is disallowed or too large, then the upload is rejected and no submission record is created.
- Given the deadline passed and policy is "block", then I cannot upload.

**US-3 (Privacy).** *As a student, I want my work private.*
- Given another student's submission ID, when I request it, then I receive 403/404 and no data.

**US-4 (Teacher grades).** *As a teacher, I want to grade and give feedback.*
- Given a submission in my course, when I save marks within range and feedback, then it is stored as a draft and students cannot see it.
- When I publish, then the student sees marks and feedback.

**US-5 (Admin audit).** *As an admin, I want to see who did what.*
- Given a grade was published, then an audit entry exists with actor, action, target, and timestamp.

## 8. Business rules

1. Allowed file types per assignment default to a safe list: PDF, DOCX, TXT, PNG, JPG, ZIP (proposed; confirm Q-004). Default max size **10 MB** (proposed, configurable).
2. Deadlines are stored in UTC and shown in the user's local time with the timezone label.
3. A submission is "late" if finalized after the deadline; handling follows the assignment's late policy.
4. Marks must be numeric, between 0 and the assignment's max marks.
5. Only published evaluations are visible to students.
6. Files are never public and are never stored in the database or on Lambda's disk.
7. Submission versions are immutable once finalized.

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | See `Rules.md` §4. Authentication via Cognito; authorization in backend; private S3; HTTPS; encryption at rest; least-privilege IAM |
| Privacy | Student records and grades are protected; follow the institution's applicable data-protection/retention rules (to be confirmed, Q-007) |
| Performance | Targets (to be measured, not claimed): normal API calls feel responsive (aim p95 under ~1 s excluding file transfer); page load per `design.md` §15 |
| Reliability | Best effort; automated RDS backups; restore tested. **No high-availability or SLA claim** |
| Scalability | Serverless components scale automatically; database is the likely limit; no enterprise-scale claim without testing |
| Cost | Stay within the minimal budget; AWS Budgets alerts; cleanup of unused resources |
| Observability | Structured logs, metrics, and alarms in CloudWatch; CloudTrail for account activity |
| Accessibility | WCAG 2.2 AA target (`design.md` §14) |
| Maintainability | IaC, migrations, tests, documentation (`Rules.md`) |
| Browser support | Latest two versions of Chrome, Edge, Firefox, Safari; responsive down to 360 px width |

## 10. Key user flows

1. **Submit:** student opens assignment → selects file → client checks type/size → app calls "request upload" → backend authorizes and returns presigned URL → browser uploads to private S3 → app calls "finalize" → backend verifies object and records version → receipt shown.
2. **Grade and publish:** teacher opens assignment → submissions list → opens a submission → downloads file → enters marks and feedback → saves draft → publishes → student sees result.
3. **Admin setup:** admin creates users → creates course → assigns teacher → enrolls students.

## 11. Data entities (summary; detail in `Architecture.md` §6)

Users · Courses · Enrollments · Assignments · Submissions · Submission Versions · Evaluations · Audit Logs.

## 12. Constraints

- Team of 2–3 students; 2–3 weeks (a strict 14-day deadline means core workflow only).
- Minimal AWS budget; RDS subject to cost feasibility.
- Must clearly separate proposed from implemented in all documentation and presentations.

## 13. Assumptions

| ID | Assumption | Confirm |
|---|---|---|
| A-01 | One institution, one AWS region | Q-003 |
| A-02 | Admin creates accounts; no public sign-up | Team |
| A-03 | One graded file version (latest) per submission | Teacher |
| A-04 | One evaluation per submission (no rubrics in MVP) | Teacher |
| A-05 | English-language UI | Team |
| A-06 | Marks are numeric (no letter grades) in MVP | Teacher |

## 14. Risks (see also `memory.md` §8)

RDS cost; Lambda-in-VPC networking cost/complexity; tight schedule; authorization bugs; SES sandbox limits for notifications; scope creep.

## 15. Success measures (observable, not invented)

- All mandatory test scenarios in `Rules.md` §8 pass and were actually run.
- End-to-end demo: create assignment → submit → grade → publish → student views result.
- Deployed via IaC with monitoring alarms and budget alerts configured.
- Documentation and deployment instructions complete.

## 16. Open questions

See `memory.md` §7 (Q-001 to Q-007).

## 17. Glossary

Presigned URL · Serverless · Authentication vs Authorization · MVP: defined in `memory.md` §11.
