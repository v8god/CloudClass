# CloudClass — Comprehensive Project Analysis & Architectural Guide

> **Author:** Antigravity AI  
> **Target Project:** CloudClass (Cloud-Based Assignment Submission & Evaluation Portal)  
> **Course / Subject:** Cloud Computing Practitioner (CCP) Term Project  
> **Project Team:** Vasundhara Dixit & Pratham Goyal  
> **Location:** `c:\Users\Dell\Downloads\ccp project\ccp project\ccp project`  
> **Documentation Date:** October 2026  

---

## 1. Executive Summary & Core Mission

**CloudClass** is a web-based academic assignment management and evaluation portal designed with a **100% serverless cloud architecture on AWS**. 

The portal solves traditional academic workflow problems:
- Lost or corrupted email attachments.
- Lack of verifiable proof of submission.
- Unreliable deadline enforcement.
- Accidental disclosure of draft/unapproved student grades.
- Cross-student access leaks.

To resolve these challenges, the system establishes a **cryptographically verifiable, role-isolated academic ledger** ensuring that identity is verified, files are stored privately and securely, actions are audited, and grades are published strictly under instructor control.

---

## 2. System Architecture & Cloud Topology

```mermaid
flowchart TD
    subgraph Client_Layer ["Client Tier (Browser)"]
        SPA["React 19 + TypeScript SPA (Vite)"]
        LocalStore["LocalStorage (Metadata State)"]
        BlobStore["IndexedDB (Binary File Storage)"]
        SPA <--> LocalStore
        SPA <--> BlobStore
    end

    subgraph CDN_Static ["Hosting & Content Delivery"]
        CF["Amazon CloudFront CDN (OAC)"]
        WebS3["Private S3 Bucket (Static Web Assets)"]
        WebS3 --> CF
        CF --> SPA
    end

    subgraph Auth_Identity ["Identity & Access"]
        Cognito["Amazon Cognito User Pool"]
        SPA -->|1. Authenticate / Issue JWT| Cognito
    end

    subgraph API_Compute ["API & Serverless Compute"]
        APIGW["Amazon API Gateway (HTTP API v2)"]
        LambdaRouter["AWS Lambda Router (Node.js 22 ARM64)"]
        
        SPA -->|2. Authorized API Request + Bearer JWT| APIGW
        APIGW -->|3. Validate JWT Claims & Route| LambdaRouter
    end

    subgraph Storage_Data ["Data & Object Persistence"]
        RDS[("Amazon RDS PostgreSQL 16")]
        PrivS3["Private Amazon S3 (Submissions Bucket)"]
        
        LambdaRouter -->|4. Verify Roles, Enrollments, Rules| RDS
        LambdaRouter -->|5. Issue Presigned PUT/GET (<=15 min)| PrivS3
        SPA -->|6. Direct Upload via Presigned PUT| PrivS3
        LambdaRouter -->|7. Verify Upload (S3 HEAD Check)| PrivS3
    end
```

### Architectural Invariants
1. **Direct-to-S3 Presigned Uploads:** File transfers bypass API Gateway and Lambda payload buffers. The browser uploads directly to private Amazon S3 via short-lived (15-minute) presigned PUT URLs.
2. **Atomic S3 HEAD Verification:** The backend confirms file existence and size via S3 `HEAD` before recording submission records in PostgreSQL. "Ghost" submissions cannot exist.
3. **Cryptographic Submission Receipt Seal:** Every finalized submission generates a verifiable digital receipt with an animated SVG submission seal (`ANIM-SUB-1`).
4. **Strict Grade Privacy by Construction:** Provisional marks and feedback have `published_at = NULL`. Both database queries and application authorization forbid sending draft marks to student endpoints.
5. **Least-Privilege Security:** Amazon S3 blocks all public access (`BlockPublicAcls = true`, `RestrictPublicBuckets = true`). CloudFront accesses web assets exclusively through Origin Access Control (OAC).

---

## 3. Technology Stack Breakdown

| Layer | Technologies Used | Key Purpose |
|---|---|---|
| **Frontend Framework** | React 19, TypeScript (Strict Mode), Vite 6 | Lightning-fast build and hydration, zero legacy technical debt |
| **Styling & Design System** | Tailwind CSS 3.4, IBM Plex Fonts, Custom CSS Tokens | Academic ledger aesthetic, liquid glass backdrop, WCAG 2.2 AA contrast |
| **Client Persistence** | `IndexedDB` (`ccp_file_store`) + `LocalStorage` | Guarantees file downloads and application state persist across browser refreshes |
| **Backend Compute** | AWS Lambda (Node.js 22 LTS, ARM64) | Scalable, pay-per-request router handling all business logic and authorization |
| **API Routing** | AWS API Gateway HTTP API (v2) | Low-latency JWT-validated route mapping to the central Lambda router |
| **Object Storage** | Amazon S3 (Submissions & Static Buckets) | Direct upload endpoint with AES256 server-side encryption |
| **Relational Database** | PostgreSQL 16 (RDS / `pg.Pool` / `mockDb.ts`) | Relational integrity across users, courses, assignments, submissions, and evaluations |
| **Infrastructure as Code** | AWS SAM (`infra/template.yaml`) | Declarative CloudFormation template for serverless resources & CloudWatch alarms |
| **Automated Testing** | Vitest 3.x (88 Automated Tests) | Unit, integration, security negative tests, and 10 mandatory evaluation scenarios |

---

## 4. Personas, Capabilities & Screen Layouts

The portal implements three distinct user personas with customized interfaces:

### 1. Student Persona (`student@cloudclass.edu`)
* **Dashboard (`StudentDashboard.tsx`):**
  * **Next Due Priority Algorithm:** Intelligently highlights the nearest unsubmitted coursework based on deadline urgency.
  * **Active Coursework Cards:** Displays assignment briefs, due dates, late policy flags, and status badges (`Submitted`, `Graded`, `Late`).
  * **Dynamic Action Buttons:** Automatically shifts from `"Submit Work"` to `"Submit Revision / Another Submission"` upon submission.
* **Assignment Submission (`AssignmentDetail.tsx`):**
  * Displays instructor guidelines and downloadable instructor attachments.
  * Drag-and-drop file uploader with client and server-side file type and size validation ($\le 10\text{ MB}$).
  * Interactive animated **Receipt Seal (`ReceiptCard.tsx`)** showing submission timestamp, version, and cryptographic hash.
  * Multi-version download button allowing students to download previous revisions.
* **Courses View (`StudentCourses.tsx`):**
  * Roster of enrolled subjects, instructor contact details, and course credit weights.
* **Academic Calendar (`AcademicCalendar.tsx`):**
  * Chronological view highlighting student submission deadlines and milestones.
* **Academic Results (`StudentResults.tsx`):**
  * Transcript view displaying verified grades and instructor feedback (drafts are strictly masked).

### 2. Teacher Persona (`teacher@cloudclass.edu`)
* **Dashboard (`TeacherDashboard.tsx`):**
  * Coursework authoring panel with danger-red **Cancel Creation** button.
  * Drag-and-drop brief attachment support (PDF, DOCX, PNG) stored in `IndexedDB`.
  * Late policy selector: `block` (reject late submissions) vs `accept_flag` (accept but flag as late).
  * Draft management: Allows instructors to save drafts and resume or publish them later.
  * Deadline extension modal with automated audit logging.
* **Teacher Review & Grading (`TeacherReview.tsx`):**
  * Split-screen evaluation layout: Left panel shows submission roster and student versions; right panel displays grading rubric and feedback inputs.
  * Direct file download for student submissions.
  * Save draft evaluation vs one-click bulk publish (`handlePublishAllGrades`).
* **Academic Calendar (`AcademicCalendar.tsx`):**
  * Instructor view showing coursework release dates, collection deadlines, and grading windows.

### 3. Administrator Persona (`admin@cloudclass.edu`)
* **Admin Governance Center (`AdminPanel.tsx`):**
  * **User Management (IAM):** Create new student/teacher accounts, switch roles (`student`, `teacher`, `admin`), and toggle account status (`active` vs `banned`).
  * **Course Management:** Create courses, assign instructors, and manage student enrollments.
  * **Central Document Repository:** Institutional repository indexing all assignment briefs, uploaded student submissions, and policies.
  * **Tamper-Evident Audit Logs:** Chronological event feed capturing logins, submissions, grading actions, and administrative modifications.

---

## 5. Dual-Mode Operation (Local Dev vs AWS Cloud)

To allow development without incurring AWS infrastructure costs, the project supports two symmetrical execution modes:

```mermaid
graph LR
    subgraph Local_Mode ["Local Development Mode"]
        UI1["React UI"] --> PStore["persistentStore.ts (LocalStorage)"]
        UI1 --> BStore["blobStorage.ts (IndexedDB)"]
        UI1 --> MAuth["authService (Mock JWT & Roles)"]
    end

    subgraph Cloud_Mode ["AWS Cloud Production Mode"]
        UI2["React UI"] --> APIGW2["API Gateway HTTP API"]
        APIGW2 --> Lambda2["AWS Lambda (index.ts)"]
        Lambda2 --> S3Cloud["Amazon S3 Submissions"]
        Lambda2 --> RDSCloud["Amazon RDS PostgreSQL"]
        UI2 --> CogCloud["Amazon Cognito"]
    end
```

- **In Local Development:** Submissions and files are saved into the browser's `IndexedDB` and `LocalStorage`. Page refreshes maintain full data persistence, and clicking "Download" generates a live browser blob download.
- **In AWS Cloud:** API Gateway routes requests to AWS Lambda, which generates pre-signed S3 URLs and persists records directly to PostgreSQL RDS.

---

## 6. Security Posture & Non-Negotiable Working Rules (`Rules.md`)

When modifying this repository, the following rules must be strictly observed:

1. **Cognito Authenticates, Backend Authorizes:**  
   Cognito verifies token signatures, but `backend/src/lib/authorize.ts` authorizer functions **must** verify course membership and resource ownership on every action.
2. **Grade Privacy by Construction:**  
   Draft marks and feedback (`published_at = NULL`) must **never** be sent to students across any endpoint or view.
3. **Cross-Access Isolation:**  
   - A student cannot view, access, or download another student's submission.
   - A teacher cannot grade or modify coursework for courses they do not teach.
4. **S3 Private Storage & Backend-Generated Keys:**  
   The submissions S3 bucket has **S3 Block Public Access** permanently enabled. Object keys must follow the strict backend structure:  
   `submissions/{courseCode}/{assignmentId}/{studentId}/{submissionId}/v{version}/{filename}`.  
   Raw user-supplied paths are never allowed.
5. **SQL Injection Prevention:**  
   All database access must use parameterized queries (`$1, $2, ...`) through `pg.Pool`. No string-concatenated SQL queries are permitted.
6. **Audit Trail Accountability:**  
   Every grade modification, role change, account ban, and assignment deletion must log an entry via `audit.ts`.

---

## 7. Automated Test Suite (88/88 Passing)

The project includes an automated test suite located in `backend/test/` validating all business requirements and the 10 mandatory evaluation scenarios from `Rules.md §8.2`:

| # | Scenario | Test File | Verified Result |
|---|---|---|---|
| **1** | Valid & Invalid Login | `mandatory_scenarios.test.ts` | ✅ PASS: Active users accepted; deactivated/unknown users rejected |
| **2** | Student Cross-Access Block | `mandatory_scenarios.test.ts` | ✅ PASS: Students rejected when attempting to read another's submission |
| **3** | Teacher Course Isolation | `mandatory_scenarios.test.ts` | ✅ PASS: Teachers rejected when attempting to grade non-assigned courses |
| **4** | Permitted Upload Flow | `mandatory_scenarios.test.ts` | ✅ PASS: Presigned PUT URL generated, S3 HEAD verified, receipt issued |
| **5** | Invalid & Oversized Files | `mandatory_scenarios.test.ts` | ✅ PASS: Blocked extensions (`.exe`) and files $> 10\text{ MB}$ rejected |
| **6** | Late Policy Enforcement | `mandatory_scenarios.test.ts` | ✅ PASS: `block` policy halts upload; `accept_flag` flags `is_late: true` |
| **7** | Draft Grade Privacy | `mandatory_scenarios.test.ts` | ✅ PASS: Unpublished evaluation queries return strictly `null` |
| **8** | Published Grade Visibility | `mandatory_scenarios.test.ts` | ✅ PASS: Grades become visible to students only after teacher publication |
| **9** | Safe Error Handling | `mandatory_scenarios.test.ts` | ✅ PASS: Internal errors sanitized; standard JSON error response returned |
| **10**| Database State Consistency | `mandatory_scenarios.test.ts` | ✅ PASS: Schema dump, purge, restore, and consistency checks verified |

---

## 8. Change Guide: What Can Be Changed vs What NOT to Change

Use this quick-reference table before requesting changes:

### ✅ Safe to Change / Customize
- **Visual Design & Layouts:** Colors, fonts, spacing, glassmorphic effects, card layouts, and responsive styling.
- **Copy & Instructional Text:** Labels, titles, assignment descriptions, help text, and button text.
- **Additional UI Views & Modals:** New tabs, filters, sorting options, analytics graphs, or quick-action buttons.
- **Mock Course & Assignment Data:** Initial mock course codes, titles, dummy students, and assignment prompts in `mockData.ts`.

### ⚠️ Change With Caution (Requires Parity Check)
- **Data Models (`types.ts` & `001_initial_schema.sql`):** Adding new fields to assignments, submissions, or users requires updating both the SQL migrations, the mock database (`mockDb.ts`), and `persistentStore.ts`.
- **Validation Rules (`validation.ts`):** Changing maximum file sizes, allowed MIME types, or deadline logic. Ensure corresponding tests in `validation.test.ts` are updated.
- **API Handler Signatures:** Altering route definitions in `backend/src/index.ts` requires updating client API calls.

### ⛔ MUST NOT Break / Invariants
- **Central Authorization (`authorize.ts`):** Do not remove ownership, role, or enrollment checks.
- **Draft Grade Masking:** Do not bypass the `published_at !== null` check for student-facing grade queries.
- **Direct S3 Upload Flow:** Do not route binary file uploads through Lambda or API Gateway.
- **S3 Public Access Restrictions:** Do not make the submissions bucket or its objects public.
- **The 88 Automated Tests:** All changes must keep the automated test suite passing.

---

*This document serves as the architectural reference for your forthcoming modifications.*

