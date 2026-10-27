# memory.md: CloudClass Project Memory

> **PURPOSE:** This is the living memory of the project. Any AI assistant or team member must read it at the start of every session and update it at the end of every session that changes anything. It is the single source of truth for *what is actually done* versus *what is only planned*.
>
> **Last updated:** 2026-10-27 · **Updated by:** Documentation generation session (no code or infrastructure exists yet)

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
| Stack (proposed) | React + TypeScript · Cognito · API Gateway · Lambda · S3 · RDS PostgreSQL · CloudFront · CloudWatch · CloudTrail · SES (optional) · AWS Budgets · AWS SAM or CDK |
| Repo URL | _not created yet_ |
| AWS account / region | _not chosen yet_ (see §6) |
| Deliverables so far | Presentation decks (detailed + "Lite"), viva Q&A, and these six docs |

## 2. Current status

| Field | Value |
|---|---|
| Current phase | **Phase 0: Documentation and planning** (see `phases.md`) |
| Overall state | **PLANNING ONLY. Nothing is built, deployed, or tested.** |
| Next task | Create the Git repository, choose the AWS region, and confirm IaC tool (SAM vs CDK) |
| Blockers | None recorded |
| Days elapsed / remaining | Not started (Day 0 of 21) |

## 3. Scope guardrails (summary)

- **MVP:** authentication, courses and enrollments, assignment create/publish/deadline, private file submission with receipts and versions, teacher grading and feedback, grade publication, basic audit log.
- **Future (not built):** notifications polish, reports, plagiarism/similarity checks, AI-assisted feedback, advanced analytics, isolated auto-grading.
- Full list lives in `PRD.md`. Any scope change must be logged in §5 and reflected in `PRD.md` and `phases.md`.

## 4. Implemented vs Proposed ledger

Legend: ⬜ Proposed (not started) · 🟨 In progress · ✅ Implemented and observed · ⛔ Dropped

| Area | Item | State | Evidence / notes |
|---|---|---|---|
| Docs | PRD, Architecture, Rules, phases, design, memory | ✅ | Generated 2026-10-27 (documents only) |
| Repo | Git repository + branch protection | ⬜ | |
| IaC | SAM/CDK project skeleton | ⬜ | |
| Auth | Cognito user pool + app client | ⬜ | |
| API | API Gateway + Lambda handlers | ⬜ | |
| Data | RDS PostgreSQL + migrations | ⬜ | |
| Storage | Private S3 submissions bucket + website bucket | ⬜ | |
| Delivery | CloudFront distribution (private S3 origin) | ⬜ | |
| Frontend | React app screens (student, teacher, admin) | ⬜ | |
| Security | Authorization tests, IAM least privilege review | ⬜ | |
| Ops | CloudWatch alarms, CloudTrail, AWS Budgets | ⬜ | |
| Quality | Automated tests, restore test | ⬜ | |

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
| D-008 | 2026-10-27 | UI built with React + TS, **CSS/Tailwind + accessible primitives + Motion**; no GSAP | No scroll-pinned timelines needed; avoid duplicate engines | Proposed, verify versions |

## 6. Resource registry (fill in as created; never store secrets)

| Resource | Name / ID / URL | Region | Created by | Date | Status |
|---|---|---|---|---|---|
| Git repository | _none_ | n/a | | | |
| AWS account (alias only) | _none_ | | | | |
| Cognito user pool | _none_ | | | | |
| API Gateway | _none_ | | | | |
| Lambda functions | _none_ | | | | |
| S3 buckets (web, submissions) | _none_ | | | | |
| CloudFront distribution | _none_ | | | | |
| RDS instance | _none_ | | | | |
| CloudWatch alarms / dashboards | _none_ | | | | |
| AWS Budgets | _none_ | | | | |

## 7. Open questions

| ID | Question | Owner | Needed by | Answer |
|---|---|---|---|---|
| Q-001 | Is RDS affordable (free tier/credits), or do we need a cheaper fallback? | Team | Before Phase 2 | |
| Q-002 | AWS SAM or CDK? | Team | Phase 0 | |
| Q-003 | Which AWS region (latency, pricing, service availability)? | Team | Phase 0 | |
| Q-004 | Max file size and allowed file types default values (proposed 10 MB; PDF, DOCX, TXT, PNG, JPG, ZIP) | Team + teacher | Phase 3 | |
| Q-005 | Late-submission policy default (block vs accept-and-flag) | Teacher | Phase 3 | |
| Q-006 | Do we need email notifications (SES) in the MVP? SES starts in sandbox mode and needs verified addresses or a production-access request | Team | Phase 5 | |
| Q-007 | Does the institution require specific data-protection or retention rules for student records? | Team | Phase 1 | |

## 8. Known issues and risks

| ID | Issue / risk | Impact | Mitigation | State |
|---|---|---|---|---|
| R-001 | RDS cost may exceed budget | High | Budget alerts; smallest instance; stop when idle; consider fallback | Open |
| R-002 | Lambda inside a VPC (to reach RDS) can need NAT or VPC endpoints, which cost money | Medium | Design network deliberately; see `Architecture.md` §9 | Open |
| R-003 | 2–3 week schedule is tight | High | Core-workflow-first; defer extras (`phases.md` §14-day plan) | Open |
| R-004 | Authorization bugs could leak student data | High | Central authorization module + dedicated tests | Open |
| R-005 | Unverified library versions in `design.md` | Low | Verify before install | Open |

## 9. Session log (append only, newest at bottom)

| Date | Who | What changed | Evidence | Next step |
|---|---|---|---|---|
| 2026-10-27 | AI (documentation session) | Generated `PRD.md`, `Architecture.md`, `Rules.md`, `phases.md`, `design.md`, `memory.md` from the project discussion so far. Corrected architecture diagram. No code or AWS resources exist. | Files only | Phase 0: create repo, pick region and IaC tool |

## 10. Lessons learned (add as the project progresses)

_None yet._

## 11. Glossary (quick)

- **Presigned URL:** a temporary, restricted link that lets the browser upload or download one S3 object.
- **Serverless:** AWS manages the servers; our code runs only when invoked.
- **Authentication vs authorization:** who you are vs what you may do.
- **MVP:** minimum viable product, the smallest complete version that works end to end.
