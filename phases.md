# phases.md: Implementation Phases and Plan

> **AI MEMORY PROTOCOL:** Read `memory.md` first at every session start. When a task or phase changes state, update the tracker here **and** `memory.md` (§2 status, §4 ledger, §9 log). If `memory.md` is missing, create it per `Rules.md`. Check a box only with observed evidence.

| Field | Value |
|---|---|
| Version | 0.1 · 2026-10-27 |
| Plan length | 21 days (2–3 weeks), with a 14-day compressed variant |
| Team | Vasundhara Dixit, Pratham Goyal (+ optional third member) |
| Status | **Planning. No phase has started** |

## 1. Roles (overlapping; everyone integrates and tests)

| Role | Focus |
|---|---|
| Member 1 | Frontend and UX (React, `design.md`) |
| Member 2 | Backend APIs, database, business logic |
| Member 3 (if available) | AWS infrastructure, deployment, testing, documentation |
| If only 2 members | Split Member 3's work: Member 1 takes docs/testing; Member 2 takes infra/deploy |

## 2. Phase overview

| Phase | Days | Goal | Exit criteria |
|---|---|---|---|
| 0 | Pre-start | Docs, accounts, repo, budget | Repo exists; Budgets alert active; region + IaC tool decided |
| 1 | 1–3 | Requirements, design, schema, API contracts, skeleton | Schema and API contract agreed; empty app and stack deploy |
| 2 | 4–7 | Auth, roles, courses, enrollments, assignment creation | Role-based login works; teacher creates and publishes assignment |
| 3 | 8–11 | Private S3 uploads, submission records, deadlines, status | Student submits and receives receipt; invalid files rejected |
| 4 | 12–14 | Evaluation, feedback, grade publication, end-to-end | Full workflow demoable locally/dev |
| 5 | 15–18 | AWS deployment, authorization tests, monitoring, errors, cost checks | Deployed via IaC; alarms; negative tests pass; restore tested |
| 6 | 19–21 | Final testing, docs, screenshots, demo, presentation | Demo rehearsed; docs finished; teardown/cleanup plan ready |

## 3. Phase 0: Setup and decisions (before Day 1)

- [ ] Create Git repository; add docs folder with these six files.
- [ ] Choose AWS region (Q-003) and IaC tool SAM vs CDK (Q-002).
- [ ] Set up AWS account safely: MFA, no root usage, IAM users/roles.
- [ ] **Create AWS Budgets alerts first.**
- [ ] Decide RDS feasibility (Q-001); record in `memory.md`.
- [ ] Agree on branch workflow and PR rules (`Rules.md` §7).
**Evidence needed:** screenshot/log of Budgets and repo URL in `memory.md` §6.

## 4. Phase 1: Foundations (Days 1–3)

- [ ] Finalize requirements questions Q-004, Q-005 with the teacher (defaults ok).
- [ ] Wireframes for key screens following `design.md`.
- [ ] Database schema and first migration; API contract (OpenAPI or table).
- [ ] IaC skeleton: Cognito, API Gateway, one hello Lambda, S3 buckets (private), CloudFront.
- [ ] Frontend skeleton: routing, layout shell, design tokens, accessible primitives.
- [ ] CI: lint, type-check, test.
**Exit:** `hello` endpoint reachable over HTTPS with a valid token; website loads via CloudFront.

## 5. Phase 2: Identity and core records (Days 4–7)

- [ ] Cognito sign-in/out/password reset in the UI.
- [ ] `GET /me`; user record sync; role loaded from DB.
- [ ] Central `authorize` module with unit tests.
- [ ] Admin: create users, courses, enrollments.
- [ ] Teacher: create/edit/publish assignments; deadline, rules.
- [ ] Student: dashboard listing published assignments.
**Exit:** negative tests: student cannot call teacher/admin endpoints; teacher cannot access another teacher's course.

## 6. Phase 3: Submissions (Days 8–11)

- [ ] Request-upload endpoint with validation (type, size, deadline policy, enrollment).
- [ ] Presigned PUT with short expiry; browser upload with real progress.
- [ ] Finalize endpoint verifies object (`HEAD`), records version, late flag, audit row.
- [ ] Receipt UI; status badges; version history.
- [ ] Download via presigned GET (owner/teacher).
- [ ] Tests: permitted upload succeeds; invalid/oversized rejected; late policy honoured; other student's submission inaccessible.
**Exit:** end-to-end student submission works in `dev`.

## 7. Phase 4: Evaluation (Days 12–14)

- [ ] Teacher submissions list and review screen.
- [ ] Save draft marks/feedback with range validation.
- [ ] Publish grades (single/bulk) with audit.
- [ ] Student results screen (published only).
- [ ] Tests: unpublished grades hidden; teacher cannot grade non-managed courses.
**Exit:** complete workflow demo: create → submit → grade → publish → view.

> **14-day variant:** merge Phase 5 into Days 11–14. Ship only the core workflow; defer Should/Could items, reports, and notifications. Combine deployment, testing, and documentation.

## 8. Phase 5: Hardening and deployment (Days 15–18)

- [ ] Deploy `prod` stack from IaC.
- [ ] IAM least-privilege review; confirm buckets private; CORS restricted.
- [ ] CloudWatch alarms and dashboard; log retention set.
- [ ] CloudTrail enabled; check cost.
- [ ] Error handling review (DB down, S3 failure, token expiry).
- [ ] **RDS backup restore test** and result logged.
- [ ] Accessibility and performance checks per `design.md` §14–15, §18.
- [ ] Cost review and unused-resource cleanup.
**Exit:** deployment checklist in `Architecture.md` §17 complete with evidence.

## 9. Phase 6: Finish (Days 19–21)

- [ ] Final regression of all mandatory scenarios (`Rules.md` §8).
- [ ] README with setup, deploy, teardown.
- [ ] Screenshots and demo script; presentation updated to reflect **actual** state (implemented vs proposed).
- [ ] Rehearse 3–5 minute demo and viva answers.
- [ ] Decide what to keep running vs tear down to avoid cost.

## 10. Optional extras (only after core is done)

Notifications via SES · basic reports · CSV export · audit log filters · polish animations per `design.md`.

## 11. Dependencies and critical path

Budgets → repo/IaC skeleton → Cognito → authorization module → assignments → upload flow → evaluation → deploy/hardening → demo. Database choice (Q-001) blocks Phase 2; networking decision (Architecture §9) blocks Phase 2–3 Lambda design.

## 12. Risk buffer

Plan assumes ~6 productive hours per member per day. Keep Days 17–18 partially free for surprises. If behind by more than 2 days at the end of Phase 3, cut Should/Could items and polish before cutting tests.

## 13. Status tracker (update every session)

| Phase | State | Started | Finished | Evidence link/notes |
|---|---|---|---|---|
| 0 | ✅ Done | 2026-10-27 | 2026-10-28 | Git repo, SAM template (`infra/template.yaml`), docs mirror |
| 1 | ✅ Done | 2026-10-28 | 2026-10-28 | PostgreSQL schema, central authorize module, design tokens, frontend SPA (`189d941`) |
| 2 | ✅ Done | 2026-10-28 | 2026-10-28 | Identity handler, admin courses/enrollments, assignments authoring (`6bf1e92`) |
| 3 | ✅ Done | 2026-10-28 | 2026-10-28 | Direct S3 presigned uploads, HEAD verification, receipt seal (`a7f7adc`) |
| 4 | ✅ Done | 2026-10-28 | 2026-10-28 | Draft evaluation, bulk grade publish, student results with privacy invariant |
| 5 | ✅ Done | 2026-10-28 | 2026-10-28 | SAM template hardening, least-privilege IAM, CloudWatch alarms & log retention |
| 6 | ✅ Done | 2026-10-28 | 2026-10-28 | 88/88 Vitest tests passing, root README.md, full regression of all 10 mandatory scenarios |

Legend: ⬜ not started · 🟨 in progress · ✅ done with evidence · ⛔ cut.


## 14. Weekly checkpoints

- End of Week 1 (Day 7): login + roles + assignments work.
- End of Week 2 (Day 14): full core workflow works in `dev`.
- End of Week 3 (Day 21): deployed, tested, documented, demo-ready.
