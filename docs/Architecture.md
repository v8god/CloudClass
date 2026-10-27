# Architecture.md: CloudClass AWS Architecture

> **AI MEMORY PROTOCOL:** Read `memory.md` first at every session start. After any session that changes the architecture, AWS resources, decisions, or status, update `memory.md` (§4 ledger, §5 decisions, §6 resource registry, §9 log) and this file. If `memory.md` is missing, create it per `Rules.md`. Never describe a component as deployed unless it was deployed and observed.

| Field | Value |
|---|---|
| Version | 0.1 · 2026-10-27 |
| Status | **PROPOSED design. Nothing is deployed.** |
| Related | `PRD.md` (requirements), `Rules.md` (security/cost rules), `phases.md` |

---

## 1. Architecture principles

1. **Serverless first:** no servers to patch; pay per use (D-003).
2. **Private by default:** private S3 buckets, private database, HTTPS everywhere.
3. **Authenticate at the edge, authorize in the backend:** Cognito proves identity; Lambda enforces course/submission/grade permissions (D-004).
4. **Files and records are separate:** files in S3, structured records in PostgreSQL (D-001, D-002).
5. **Direct-to-S3 uploads** with short-lived presigned URLs (D-005).
6. **Everything as code** (SAM or CDK), tagged, and cost-aware.
7. **Honest scope:** no high-availability or enterprise-scale claims without testing.

## 2. High-level diagram

```mermaid
flowchart LR
  U[Users: students, teachers, admins<br/>Browser]

  subgraph Delivery[Frontend delivery]
    CF[Amazon CloudFront<br/>HTTPS]
    S3W[(S3 website bucket<br/>private origin)]
  end

  subgraph Auth[Identity]
    COG[Amazon Cognito<br/>sign-in and tokens]
  end

  subgraph API[Application layer]
    APIGW[API Gateway<br/>HTTPS API + token check]
    LAM[AWS Lambda<br/>business logic + authorization]
  end

  subgraph Data[Data and files]
    RDS[(Amazon RDS PostgreSQL<br/>private)]
    S3F[(S3 submissions bucket<br/>private, Block Public Access)]
  end

  subgraph Ops[Monitoring, audit, cost]
    CW[CloudWatch logs, metrics, alarms]
    CT[CloudTrail]
    BG[AWS Budgets]
    SES[SES optional email]
  end

  U -->|load app| CF --> S3W
  U -->|sign in| COG
  U -->|API call + token| APIGW
  APIGW -.->|validate token| COG
  APIGW --> LAM
  LAM -->|SQL queries| RDS
  LAM -->|create presigned URL| S3F
  U -.->|direct upload/download via presigned URL| S3F
  LAM -.-> SES
  APIGW -.-> CW
  LAM -.-> CW
  CT -.-> CW
```

**Correctness notes (do not regress):**
- Cognito is **not** a hop between the user and API Gateway. The browser signs in to Cognito, receives tokens, then calls API Gateway with the access/ID token. API Gateway validates it.
- The browser **never** talks to RDS.
- Lambda **never** keeps uploaded files on its local disk.
- S3 submissions bucket is **never** public.

## 3. Service roles and justification

| Service | Role | Why this choice | Notes |
|---|---|---|---|
| Amazon CloudFront | HTTPS delivery of the React app | Fast, HTTPS, lets the website bucket stay private | Use Origin Access Control (OAC) for the S3 origin |
| S3 (website bucket) | Hosts static React build | Cheap static hosting | Private; only CloudFront can read |
| Amazon Cognito (User Pool) | Sign-in, password reset, tokens | Managed identity, no password handling code | Self sign-up disabled (D-007) |
| API Gateway | HTTPS API front door | Token validation (Cognito authorizer), throttling, routing | REST or HTTP API: decide in Phase 1 (log decision) |
| AWS Lambda | Business logic, authorization, SQL access | No servers; pay per request | Node.js/TypeScript; one function per route group |
| Amazon RDS PostgreSQL | Relational records | Joins, constraints, transactions, audit | **Budget-dependent** (R-001) |
| S3 (submissions bucket) | Private file storage | Object storage fits whole files; scales; durable; presigned URLs | Versioning optional; encryption on |
| CloudWatch | Logs, metrics, alarms | Native integration | Structured JSON logs; retention set |
| CloudTrail | AWS account activity audit | Compliance/audit trail | Management events; check cost/retention |
| AWS Budgets | Spending alerts | Cost control | Create first (Rules §5.1) |
| SES (optional) | Email notifications | Cheap email | Sandbox limits (Q-006) |
| AWS SAM or CDK | Infrastructure as code | Repeatable deploys | Decide in Phase 0 (Q-002) |
| Secrets Manager / SSM Parameter Store | DB credentials/config | No secrets in code | Pick based on cost; log decision |

## 4. Key request flows

### 4.1 Load the website
Browser → CloudFront (HTTPS) → private S3 website bucket (via OAC) → React app.

### 4.2 Sign in
Browser → Cognito (SRP/password) → tokens (ID, access, refresh) kept in memory/secure storage per the frontend library's guidance.

### 4.3 Any API call
Browser (with token) → API Gateway → validates token → Lambda → **authorize** (load user + role from DB; check course membership/ownership) → act → JSON response.

### 4.4 Submit a file (sequence)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API Gateway
  participant L as Lambda
  participant D as RDS
  participant S as S3 (private)
  B->>A: POST /assignments/{id}/uploads (token, filename, type, size)
  A->>L: validated request
  L->>D: check enrollment, published, deadline policy, rules
  L-->>B: 403/400 if not allowed
  L->>S: create presigned PUT (short-lived, one key, size/type conditions)
  L-->>B: {uploadUrl, submissionDraftId, key}
  B->>S: PUT file directly
  B->>A: POST /submissions/{draftId}/finalize
  A->>L: validated request
  L->>S: HEAD object (exists, size, type)
  L->>D: insert submission/version, mark late if needed, write audit row
  L-->>B: receipt {id, filename, size, time, status}
```

### 4.5 Grade and publish
Teacher → `PUT /submissions/{id}/evaluation` (draft marks/feedback) → Lambda authorizes teacher-of-course → saves. `POST /assignments/{id}/publish-grades` → sets `published_at`, audit row. Students' read endpoints filter on `published_at IS NOT NULL`.

### 4.6 Download a file
Authorized user requests download → Lambda authorizes (owner student or course teacher) → creates short-lived presigned GET → browser downloads from S3. Teacher downloads are audited.

## 5. Authorization model

- **Identity:** Cognito `sub` maps to `users.cognito_sub`.
- **Role source of truth:** `users.role` in PostgreSQL (`student|teacher|admin`). Cognito groups may mirror it, but the backend still checks the DB.
- **Central module** `authorize` exposes helpers such as `requireRole`, `requireCourseTeacher(courseId)`, `requireEnrolledStudent(courseId)`, `requireSubmissionOwnerOrTeacher(submissionId)`.
- **Default deny:** a handler without an explicit authorization call fails review.
- **Grade visibility:** student queries always join on `evaluations.published_at IS NOT NULL`.
- **Return 404 (not 403)** for resources a user should not know exist, where appropriate, to avoid leaking existence.

## 6. Data model (proposed PostgreSQL)

```mermaid
erDiagram
  USERS ||--o{ ENROLLMENTS : enrolls
  COURSES ||--o{ ENROLLMENTS : has
  COURSES ||--o{ ASSIGNMENTS : contains
  ASSIGNMENTS ||--o{ SUBMISSIONS : receives
  USERS ||--o{ SUBMISSIONS : submits
  SUBMISSIONS ||--o{ SUBMISSION_VERSIONS : has
  SUBMISSIONS ||--o| EVALUATIONS : receives
  USERS ||--o{ AUDIT_LOGS : performs
```

Draft DDL (illustrative; migrations are the source of truth):

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cognito_sub TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','teacher','admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  teacher_id UUID NOT NULL REFERENCES users(id),  -- or a course_teachers table for many teachers
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE enrollments (
  course_id UUID NOT NULL REFERENCES courses(id),
  student_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);

CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  description TEXT,
  deadline_at TIMESTAMPTZ NOT NULL,
  max_marks NUMERIC(6,2) NOT NULL CHECK (max_marks > 0),
  late_policy TEXT NOT NULL CHECK (late_policy IN ('block','accept_flag')),
  allowed_types TEXT[] NOT NULL,
  max_size_bytes BIGINT NOT NULL CHECK (max_size_bytes > 0),
  status TEXT NOT NULL CHECK (status IN ('draft','published','closed')) DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments(id),
  student_id UUID NOT NULL REFERENCES users(id),
  latest_version INT NOT NULL DEFAULT 1,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE submission_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES submissions(id),
  version INT NOT NULL,
  s3_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, version)
);

CREATE TABLE evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES submissions(id),
  marks NUMERIC(6,2) NOT NULL CHECK (marks >= 0),
  feedback TEXT,
  graded_by UUID NOT NULL REFERENCES users(id),
  published_at TIMESTAMPTZ,            -- NULL = draft (hidden from student)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON submissions (assignment_id);
CREATE INDEX ON assignments (course_id, status);
CREATE INDEX ON audit_logs (created_at DESC);
```

Validation (e.g., `marks <= assignments.max_marks`) is enforced in the backend (and optionally by trigger).

## 7. API surface (proposed REST endpoints)

| Method + path | Role | Purpose |
|---|---|---|
| `GET /me` | any | Current user + role |
| `POST /admin/users`, `PATCH /admin/users/{id}` | admin | Manage users/roles |
| `POST /admin/courses`, `PUT /admin/courses/{id}/enrollments` | admin | Courses, enrollments |
| `GET /courses` | any | Courses for current user |
| `POST /courses/{id}/assignments` | teacher | Create draft |
| `PATCH /assignments/{id}`, `POST /assignments/{id}/publish`, `POST /assignments/{id}/close` | teacher | Manage assignment |
| `GET /courses/{id}/assignments`, `GET /assignments/{id}` | student/teacher | List/view (students: published only) |
| `POST /assignments/{id}/uploads` | student | Request presigned upload |
| `POST /submissions/{draftId}/finalize` | student | Finalize and get receipt |
| `GET /assignments/{id}/my-submission` | student | Own status and versions |
| `GET /submissions/{id}/download?version=n` | owner/teacher | Presigned GET |
| `GET /assignments/{id}/submissions` | teacher | List submissions |
| `PUT /submissions/{id}/evaluation` | teacher | Save draft marks/feedback |
| `POST /assignments/{id}/publish-grades` | teacher | Publish grades |
| `GET /my-results` | student | Published results only |
| `GET /admin/audit` | admin | Audit log |

Conventions: JSON; errors `{ "error": { "code", "message" } }`; pagination via `limit` + `cursor`; request schema validation on every route.

## 8. S3 design

| Bucket | Access | Settings |
|---|---|---|
| `cloudclass-<env>-web` | CloudFront OAC only | Block Public Access ON, SSE, no website hosting endpoint |
| `cloudclass-<env>-submissions` | Presigned URLs from Lambda only | Block Public Access ON, SSE (SSE-S3 or KMS: decide by cost), bucket policy denies non-TLS, CORS limited to app origin, optional versioning, lifecycle for incomplete multipart uploads |

Key format: `submissions/{courseId}/{assignmentId}/{studentId}/{submissionId}/v{n}/{uuid}`.
Presigned PUT conditions: content-type, max length, expiry ≤ 5 min (target). Teacher/student downloads use presigned GET with similarly short expiry.

## 9. Networking and database access (important cost/design decision)

- RDS stays **private** (no public endpoint). Lambda functions that query it must be able to reach it, typically by running **inside the VPC**.
- Lambda in a VPC loses default internet access. Calls to AWS services then need **VPC endpoints** (S3 gateway endpoint is free; interface endpoints cost) or a **NAT Gateway** (always-on cost). Presigned URL creation is a local signing operation and does not call S3, but Cognito/SES/Secrets Manager calls from Lambda may need a route.
- **Design rule:** keep the data-access Lambdas inside the VPC and minimize their outbound calls; use the S3 gateway endpoint; avoid NAT unless budgeted (Rules §5.6). Log the final choice in `memory.md` (R-002).
- Consider **RDS Proxy** only if connection exhaustion appears and budget allows; otherwise reuse connections in the Lambda execution environment and keep a small pool.
- **Fallback if RDS is not affordable (decision needed, Q-001):** record an ADR before changing the data layer; the PRD data model assumes relational constraints.

## 10. Security architecture (summary; rules in `Rules.md` §4)

HTTPS only · Cognito auth · backend authorization · private buckets · short-lived presigned URLs · file validation · encryption at rest · least-privilege IAM roles per function · Secrets Manager/SSM · audit logging in DB + CloudTrail · API throttling · restricted CORS · no sensitive data in logs.

IAM sketch: each Lambda role gets only what it needs, for example the upload function: `s3:PutObject` on `submissions/*` of one bucket (for signing) + VPC network permissions + CloudWatch Logs + read of its own secret; the grading function has no S3 write.

## 11. Observability

- **Logs:** structured JSON with `requestId`, `userId`, `route`, `latencyMs`, `outcome` (no sensitive data). Set retention (for example 14–30 days) to control cost.
- **Metrics/alarms:** Lambda errors and throttles, API 5XX rate, RDS CPU/storage/connections, S3 4xx spikes (optional), budget thresholds.
- **Audit:** DB `audit_logs` + CloudTrail.
- **Dashboards:** one CloudWatch dashboard for API, Lambda, RDS.

## 12. Environments and deployment

| Env | Purpose |
|---|---|
| `dev` | Development and testing; may be torn down |
| `prod` | Demonstration/"production-oriented" environment (single region) |

Pipeline: Git → lint/type-check/tests → IaC deploy (SAM or CDK) → build and upload frontend → CloudFront invalidation → smoke tests → monitoring check. Keep rollback simple: redeploy previous commit; database migrations are forward-only, so take a snapshot before migration.

Proposed repository layout:

```
cloudclass/
  infra/            # SAM template or CDK app
  backend/src/      # handlers/, lib/ (authorize, db, s3, validation, audit), migrations/
  backend/test/
  frontend/src/     # app, pages, components, lib, styles
  docs/             # PRD.md, Architecture.md, Rules.md, phases.md, design.md, memory.md
  .github/workflows/
  README.md
```

## 13. Backup and recovery

Automated RDS backups on (retention per budget), manual snapshot before risky migrations, **restore test performed and logged in `memory.md`**. S3 versioning optional for submissions (cost trade-off). No cross-region DR in MVP.

## 14. Cost controls

Budgets alert first · smallest suitable RDS · short log retention · avoid NAT · lifecycle rules · tag everything · weekly cost review in `memory.md` · teardown script/IaC destroy for `dev`. Pricing must be verified on official AWS pages before decisions.

## 15. Architecture decisions (ADR summary)

| ID | Decision | Alternatives considered | Reason |
|---|---|---|---|
| D-001 | S3 object storage for files | EBS (needs a server), EFS (shared file system, higher cost/complexity) | Files are whole objects; serverless backend |
| D-002 | RDS PostgreSQL | DynamoDB (weak for relational joins) | Connected data and transactions |
| D-003 | Lambda + API Gateway | EC2/ECS | No server management; small team |
| D-004 | Backend authorization | Cognito groups only | Resource-level rules need DB context |
| D-005 | Presigned direct upload | Upload through Lambda | Payload limits, cost, no public bucket |

## 16. Known limitations (state honestly)

Not tested for scale; single region; no malware scanning; no plagiarism checks; RDS cost uncertainty; SES sandbox; no high-availability guarantee.

## 17. Verification checklist before claiming "deployed"

- [ ] IaC deploys cleanly from scratch.
- [ ] Authorization negative tests pass.
- [ ] Buckets confirmed private (Block Public Access ON).
- [ ] Presigned URL expiry verified.
- [ ] Alarms and budgets exist.
- [ ] Restore test performed.
- [ ] `memory.md` ledger updated with evidence.
