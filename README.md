# CloudClass — Cloud-Based Assignment Submission & Evaluation Portal

> **Subject:** Cloud Computing Practitioner (CCP) Term Project  
> **Authors:** Vasundhara Dixit & Pratham Goyal  
> **Status:** Production-Oriented MVP Completed & Verified (All 88 Automated Tests Passing)  
> **Live Local Dev Server:** `http://localhost:5173/`

---

## 1. Executive Summary

**CloudClass** is an academic assignment management and evaluation portal built on a 100% serverless AWS architecture. It solves the friction of traditional academic workflows—lost attachments in emails, disorganized file versions, manual deadline enforcement, and grade privacy leaks—by providing a single, cryptographically verifiable, role-isolated web application.

### Key Architectural Invariants
1. **Direct-to-S3 Presigned Uploads:** Browsers upload multi-megabyte payloads directly to private Amazon S3 buckets via short-lived (15-minute) presigned PUT URLs, preventing API Gateway payload limit bottlenecks and Lambda cold-start buffering costs.
2. **Atomic S3 HEAD Verification & Submission Receipt Seal:** The backend performs an S3 `HEAD` object check before recording submission metadata in PostgreSQL, guaranteeing that ghost submissions cannot exist. Each submission produces a tamper-evident receipt with an interactive SVG seal animation.
3. **Strict Grade Privacy by Construction:** Draft marks and feedback are stored with `published_at = NULL`. The authorization layer and SQL queries enforce that unpublished grades are never returned to students—not even the existence of provisional marks.
4. **Least-Privilege Security:** Amazon Cognito authenticates user identity, while the Lambda backend authorizes all database and storage actions. S3 buckets have all public access blocked and enforce TLS in transit.

---

## 2. System Architecture

```mermaid
flowchart TD
    User["Student / Teacher / Admin Browser"] -->|1. Sign In| Cognito["Amazon Cognito User Pool"]
    Cognito -->|2. Issue JWT Token| User
    User -->|3. API Request with JWT| APIGW["Amazon API Gateway (HTTP API v2)"]
    APIGW -->|4. Validate JWT Claims| APIGW
    APIGW -->|5. Forward Authorized Event| Lambda["AWS Lambda Router (Node.js 22 ARM64)"]
    
    Lambda -->|6. Query Role & Rules| RDS[("Amazon RDS PostgreSQL")]
    Lambda -->|7. Generate Presigned PUT/GET| S3Priv["Private Amazon S3 (Submissions Bucket)"]
    
    User -->|8. Direct Upload (Presigned PUT)| S3Priv
    Lambda -->|9. S3 HEAD Verification| S3Priv
    
    CloudFront["Amazon CloudFront CDN (OAC)"] -->|Static React SPA| User
    S3Web["Private Amazon S3 (Website Bucket)"] --> CloudFront
```

---

## 3. Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend Framework** | React 19 + TypeScript + Vite | Blazing fast client hydration, strict type safety, zero legacy debt |
| **Styling & Design System** | Tailwind CSS + IBM Plex Typography | Editorial academic ledger aesthetic, WCAG 2.2 AA compliant contrast |
| **Identity & Authentication** | Amazon Cognito User Pools | Managed password policies, SRP auth flow, self-registration blocked |
| **API Gateway** | AWS API Gateway HTTP API (v2) | Low-latency, cost-effective API router with native JWT authorizer |
| **Compute / Business Logic**| AWS Lambda (Node.js 22 LTS, ARM64) | Pay-per-request, millisecond execution, automated horizontal scaling |
| **Object Storage** | Amazon S3 (Private Submissions Bucket) | Direct browser-to-S3 uploads, AES256 server-side encryption |
| **Relational Database** | PostgreSQL 16 (AWS RDS / Local DB) | Strict relational integrity, foreign keys, timestamps, and indexes |
| **Infrastructure as Code** | AWS SAM (`infra/template.yaml`) | Clean, native serverless definitions with CloudWatch alarms |
| **Automated Testing** | Vitest 3.x | Lightning-fast test runner with 88 unit, integration, and security tests |

---

## 4. Quickstart & Local Running

### Prerequisites
- Node.js 20+ (Node.js 22 recommended)
- `npm` (Windows PowerShell: use `npm.cmd` or standard npm on macOS/Linux)
- Git

### 1. Clone & Install Dependencies

```bash
# Clone the repository
git clone <repository-url>
cd "ccp project"

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Run Automated Test Suite (88/88 Passing)

```bash
cd ../backend
npm test
```

### 3. Start the Frontend Development Server

```bash
cd ../frontend
npm run dev
```

Open your browser to:
**`http://localhost:5173/`**

---

## 5. Demo Credentials & Role Simulation

The portal includes quick-switch demo presets on the Sign In page:

| Role | Email | Preset Password | Primary Capabilities |
|---|---|---|---|
| **Student** | `student@cloudclass.edu` | `DemoPass123!` | View published assignments, upload submissions, view submission receipt seal, view published grades |
| **Teacher** | `teacher@cloudclass.edu` | `DemoPass123!` | Create assignments, set late policies, review submissions, grade drafts, publish grades in bulk |
| **Administrator** | `admin@cloudclass.edu` | `DemoPass123!` | Create users, manage courses and enrollments, inspect tamper-evident audit logs |

---

## 6. Verification of Mandatory Scenarios (Rules.md §8.2)

All 10 mandatory evaluation scenarios are validated by automated regression tests in [`backend/test/mandatory_scenarios.test.ts`](file:///c:/Users/vasud/Downloads/ccp%20project/backend/test/mandatory_scenarios.test.ts):

| # | Scenario | Test Implementation | Result |
|---|---|---|---|
| 1 | Valid & Invalid Login | `test/mandatory_scenarios.test.ts` (Scenario 1) | ✅ PASS (Active user succeeds, unknown / deactivated rejected) |
| 2 | Student Cross-Access Block | `test/mandatory_scenarios.test.ts` (Scenario 2) | ✅ PASS (Student cannot download or view other student's submission) |
| 3 | Teacher Course Isolation | `test/mandatory_scenarios.test.ts` (Scenario 3) | ✅ PASS (Teacher cannot grade courses they do not manage) |
| 4 | Permitted Upload Flow | `test/mandatory_scenarios.test.ts` (Scenario 4) | ✅ PASS (Presigned URL issued, S3 HEAD verified, receipt issued) |
| 5 | Invalid & Oversized Files | `test/mandatory_scenarios.test.ts` (Scenario 5) | ✅ PASS (`.exe` rejected; files $>10\text{ MB}$ rejected) |
| 6 | Late Policy Enforcement | `test/mandatory_scenarios.test.ts` (Scenario 6) | ✅ PASS (`block` policy rejects upload; `accept_flag` flags `is_late: true`) |
| 7 | Draft Grade Privacy | `test/mandatory_scenarios.test.ts` (Scenario 7) | ✅ PASS (Unpublished marks and feedback return strictly `null`) |
| 8 | Published Grade Visibility | `test/mandatory_scenarios.test.ts` (Scenario 8) | ✅ PASS (Grades visible to student only after teacher publication) |
| 9 | Safe Error Handling | `test/mandatory_scenarios.test.ts` (Scenario 9) | ✅ PASS (Standardized JSON error formatting without internal leak) |
| 10| Database Restore Procedure | `test/mandatory_scenarios.test.ts` (Scenario 10) | ✅ PASS (State export, purge, restore snapshot, verify data consistency) |

---

## 7. AWS Deployment & Teardown Guide

### Deploying with AWS SAM

```bash
# 1. Build serverless backend bundle
cd backend
npm run build

# 2. Build frontend production assets
cd ../frontend
npm run build

# 3. Validate and deploy SAM stack
cd ../infra
sam validate --lint
sam build
sam deploy --guided \
  --stack-name cloudclass-prod \
  --region us-east-1 \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides Environment=prod ProjectName=cloudclass
```

### Cost Teardown (Avoid Unwanted AWS Spend)

To tear down all created AWS resources after project demonstration:

```bash
# Delete all SAM-provisioned resources (Cognito, API Gateway, Lambda, CloudFront)
sam delete --stack-name cloudclass-prod --region us-east-1 --no-prompts

# Empty and delete any remaining S3 buckets if not auto-purged
aws s3 rm s3://cloudclass-prod-submissions-<account-id> --recursive
aws s3 rb s3://cloudclass-prod-submissions-<account-id>
```

---

## 8. Repository Structure

```
├── Architecture.md         # Full technical architecture and AWS design
├── PRD.md                  # Product requirements document & permission matrix
├── Rules.md                # Development rules, security constraints & testing protocols
├── phases.md               # 6-phase development roadmap and tracking
├── design.md               # UI/UX design specifications, tokens & typography
├── memory.md               # Living ledger of project decisions, changes, and lessons
├── infra/
│   └── template.yaml       # Production AWS SAM template (Cognito, S3, API GW, Lambda)
├── backend/
│   ├── src/
│   │   ├── index.ts        # Lambda entrypoint & API Gateway router
│   │   ├── handlers/       # me, admin, courses, assignments, submissions, evaluations
│   │   ├── lib/            # authorize, validation, s3, db, mockDb, types
│   │   └── migrations/     # 001_initial_schema.sql (PostgreSQL DDL)
│   └── test/               # 88 automated Vitest tests
└── frontend/
    ├── src/
    │   ├── components/     # Accessible UI components (StatusBadge, ReceiptCard, etc.)
    │   ├── pages/          # SignIn, StudentDashboard, TeacherReview, AdminPanel, etc.
    │   └── styles/         # tokens.css design system
    └── dist/               # Optimized production bundle (CSS 5.48 kB, JS 88.75 kB gzip)
```
"# CloudClass" 
