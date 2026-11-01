# CloudClass Multi-Device Shared Data Architecture & Local Host Deployment Plan (implementation3.md)

> **Document Type:** Comprehensive Architectural & Technical Implementation Plan  
> **Target Path:** `leftovers/implementation3.md`  
> **Status:** Proposal & Plan  
> **System:** CloudClass Academic Coursework & Evaluation Portal  
> **Runtime Target:** Node.js (v24.x built-in `node:sqlite`), SQLite 3, Single-Host HTTP Service  
> **Date:** November 2026  

---

## Executive Summary & Objectives

The CloudClass platform is currently architected as a client-side prototype: application entities (users, courses, assignments, submissions, evaluations, audit logs, documents) are serialized into browser `localStorage`, and binary submissions/documents are stored in browser `IndexedDB`. Consequently, each browser instance operates as an isolated data silo. Changes made on one device (such as an Administrator creating an account or a Teacher publishing an assignment) are completely invisible to other devices or browsers.

This implementation plan defines the complete engineering roadmap to:
1. **Transition the source of truth to a shared backend service and SQLite database**, enabling real-time multi-device collaboration over a local network or single host without requiring paid cloud infrastructure or external SaaS dependencies.
2. **Modernize authentication**: replace hardcoded demo profiles and ignored passwords with administrator-provisioned accounts, server-side password hashing (using `bcrypt` / `node:crypto`), and role-based route enforcement.
3. **Refactor the Login page**: eliminate personal demo shortcuts (Vasundhara, Aarav, Prof. Pratham) while preserving the aesthetic two-panel layout and providing clean, role-neutral or guided entry choices.
4. **Centralize file uploads**: replace browser IndexedDB with backend disk storage, preserving checksum validation, submission versioning, late policies, and authorized download workflows.
5. **Preserve existing design and workflows**: maintain the calm forest-and-lavender theme, high-contrast inputs, typography, modals, and grading flows without regression.

---

## 1. Existing System Audit & Current Mechanism Summary

Before designing the shared backend, an audit of the current implementation was performed:

| Subsystem | Existing Implementation Location | Current Mechanism & Limitations |
|---|---|---|
| **Authentication** | `frontend/src/lib/auth.ts`, `frontend/src/pages/SignIn.tsx` | - Hardcoded `DEMO_CREDENTIALS` for `vasundhara@cloudclass.edu`, `pratham@cloudclass.edu`, `admin@cloudclass.edu`.<br>- `authService.signIn(email, _password)` **completely ignores the password**.<br>- Auth session is saved in `localStorage` under `cloudclass_auth_session`.<br>- Bypasses backend; role is read from `persistentStore` or demo objects. |
| **Assignments** | `frontend/src/lib/persistentStore.ts`, `TeacherDashboard.tsx`, `StudentDashboard.tsx` | - Initialized from `INITIAL_ASSIGNMENTS` in `mockData.ts`.<br>- Saved in `localStorage` (`ccp_store_assignments_v2`).<br>- Filtering is purely client-side: students filter by enrolled course IDs and `status === 'published'`.<br>- Cross-device changes are impossible because `localStorage` is device-bound. |
| **Courses & Enrollments** | `frontend/src/pages/AdminPanel.tsx`, `persistentStore.ts` | - Saved in `localStorage` (`ccp_store_courses_v2`).<br>- Course object contains `enrolledStudentIds: string[]`.<br>- Admin assigns teacher by email and students by multi-select checkboxes in modal.<br>- Changes persist only within the local browser. |
| **Submissions** | `frontend/src/App.tsx` (`handleSubmitWork`), `persistentStore.ts` | - Saved in `localStorage` (`ccp_store_submissions_v2`).<br>- Client checks `latePolicy` against client system clock.<br>- Client increments `latestVersion = existingSub ? latestVersion + 1 : 1`.<br>- Submissions created by a student on Device A never reach Device B. |
| **Grades & Evaluations** | `TeacherReview.tsx`, `TeacherDashboard.tsx`, `StudentResults.tsx` | - Stored directly as an embedded object `evaluation: { marks, feedback, gradedBy, publishedAt }` inside the submission record in `localStorage`.<br>- Student views hide evaluation if `publishedAt === null`.<br>- Grades entered by a teacher remain local to that teacher's browser. |
| **Documents & Policies** | `AdminPanel.tsx`, `InstitutionalPolicyModal.tsx`, `persistentStore.ts` | - Saved in `localStorage` (`ccp_store_documents_v2`).<br>- Institutional policies target `['student', 'teacher']`, have `displayDuration: 'always' | 'until_date'`, and optional image attachments.<br>- Policy acknowledgements stored in `ccp_store_policy_acks_v1` per `userId`. |
| **Audit Logs** | `App.tsx` (`addAuditLog`), `AdminPanel.tsx` | - Saved in `localStorage` (`ccp_store_audit_logs_v2`).<br>- Appended whenever actions occur (auth, course edits, grading, uploads).<br>- Only visible to the local browser session. |
| **File Uploads** | `frontend/src/lib/blobStorage.ts` | - Browser **`IndexedDB`** (`cloudclass_blob_db`, store `files`).<br>- Stores binary `Blob` with metadata (`key, name, type, size, data, uploadedAt`).<br>- `triggerBrowserDownload` reads from local IndexedDB; fallback generates synthetic text.<br>- **Critical Defect**: Files submitted on one computer cannot be downloaded by a teacher on another computer. |

---

## 2. Target Architecture: Node.js + SQLite Shared Backend

```
+--------------------------------------------------------------------------------------------------+
|                                    SHARED HOST (Single Machine)                                  |
|                                                                                                  |
|   +---------------------------------------+      +-------------------------------------------+   |
|   |   Static Web Server (Port 3000)       |      |   API & File Service (Port 3000 /api)     |   |
|   |   Serves compiled React SPA           | <--->|   - Node.js HTTP Server                   |   |
|   |   (HTML, JS, CSS, assets, logo.png)   |      |   - Session Auth & Password Verification  |   |
|   +---------------------------------------+      |   - RBAC & Business Logic Handler         |   |
|                       ^                          +-------------------------------------------+   |
|                       |                                        |                     |           |
|                       |                                        v                     v           |
|                       |                             +--------------------+ +-------------------+ |
|                       |                             |  SQLite 3 Database | | File System Store | |
|                       |                             |  (cloudclass.db)   | | (/data/uploads)   | |
|                       |                             +--------------------+ +-------------------+ |
+-----------------------|--------------------------------------------------------------|-----------+
                        |                                                              |
                        +------------------------------+-------------------------------+
                                                       | (LAN / Wi-Fi: http://192.168.x.x:3000)
                                                       v
         +---------------------------------------------+---------------------------------------------+
         |                                             |                                             |
         v                                             v                                             v
+-------------------------+               +-------------------------+               +-------------------------+
| Device A: Administrator |               | Device B: Teacher       |               | Device C: Student       |
| (Creates users/courses) |               | (Publishes coursework)  |               | (Submits files & views) |
+-------------------------+               +-------------------------+               +-------------------------+
```

### Key Architectural Decisions:
1. **Engine Selection: Node.js + Native `node:sqlite` (or `better-sqlite3`)**:
   - The verified runtime environment possesses Node.js v24.22.1 with native `DatabaseSync` (`node:sqlite`).
   - Zero external database installation or background service (PostgreSQL daemon, Docker, AWS RDS) is required.
   - Everything resides in a single, robust file `backend/data/cloudclass.db`.
2. **Password Security**:
   - Built-in `bcryptjs` (already present in the runtime cache) or `node:crypto.scryptSync`.
   - Passwords salted and hashed with 10 rounds of bcrypt. Plaintext passwords are never stored or logged.
3. **Shared File Storage**:
   - Uploaded files are written directly to `backend/data/uploads/{category}/{courseCode}/{subfolder}/{uuid}_{filename}`.
   - File metadata (original name, mime type, size, upload timestamp, author, hash) is recorded in SQLite.
   - Secure download endpoint `/api/files/:fileId` streams the file with authorized content-disposition and MIME headers.
4. **Single-Host Unified Server**:
   - The backend serves both the REST API `/api/*` and the static frontend build (`frontend/dist`) on a single port (e.g., `3000`).
   - Binding to `0.0.0.0` allows all devices on the same Wi-Fi or LAN to access the full portal via `http://<SERVER_IP>:3000`.
   - During local development, Vite dev proxy (`localhost:5173` -> `localhost:3000`) allows live hot-reloading.

---

## 3. Database Schema Design (SQLite)

The relational schema directly mirrors and enhances the existing PostgreSQL design in `backend/src/migrations/001_initial_schema.sql` while accommodating all frontend entities:

```sql
-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
  department TEXT,
  student_or_faculty_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'banned')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Courses Table
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL COLLATE NOCASE,
  title TEXT NOT NULL,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  schedule TEXT,
  room TEXT,
  syllabus_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Course Enrollments (Many-to-Many)
CREATE TABLE IF NOT EXISTS enrollments (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (course_id, student_id)
);

-- 4. Assignments Table
CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  deadline_at TEXT NOT NULL,
  max_marks REAL NOT NULL CHECK (max_marks > 0),
  late_policy TEXT NOT NULL CHECK (late_policy IN ('block', 'accept_flag')),
  allowed_types TEXT NOT NULL,          -- JSON array e.g. ["pdf","docx","zip"]
  max_size_bytes INTEGER NOT NULL,      -- e.g. 52428800 (50MB)
  status TEXT NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'closed')) DEFAULT 'draft',
  scheduled_at TEXT,
  published_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Assignment Attachment Briefs
CREATE TABLE IF NOT EXISTS assignment_attachments (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. Submissions Table (One per student per assignment)
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  latest_version INTEGER NOT NULL DEFAULT 1,
  is_late INTEGER NOT NULL DEFAULT 0,   -- Boolean flag (0 or 1)
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'late', 'graded')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (assignment_id, student_id)
);

-- 7. Submission Versions Table (Immutable version history)
CREATE TABLE IF NOT EXISTS submission_versions (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (submission_id, version)
);

-- 8. Evaluations Table (Grading records)
CREATE TABLE IF NOT EXISTS evaluations (
  id TEXT PRIMARY KEY,
  submission_id TEXT UNIQUE NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  marks REAL NOT NULL CHECK (marks >= 0),
  feedback TEXT,
  graded_by TEXT NOT NULL REFERENCES users(id),
  published_at TEXT,                   -- NULL indicates private draft; ISO string indicates published
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 9. Documents & Institutional Policy Broadcasts
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  file_type TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('submission', 'assignment_brief', 'institutional')),
  uploaded_by TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
  course_code TEXT,
  assignment_id TEXT,
  description TEXT,
  target_roles TEXT,                   -- JSON array e.g. ["student", "teacher"]
  display_duration TEXT CHECK (display_duration IN ('always', 'until_date')),
  expires_at TEXT,
  image_url TEXT,
  pdf_url TEXT
);

-- 10. User Policy Acknowledgements
CREATE TABLE IF NOT EXISTS policy_acknowledgements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  acknowledged_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, document_id)
);

-- 11. Tamper-Evident Security Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT REFERENCES users(id),
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details TEXT,                        -- JSON formatted details
  timestamp TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_lookup ON submissions(assignment_id, student_id);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp DESC);
```

---

## 4. Accounts, Roles, & Authentication Architecture

### 4.1 Account Provisioning Rules (No Public Signup)
1. Public registration is strictly prohibited per institutional specification.
2. An Administrator creates user accounts via the Admin Panel (`/admin/users`).
3. During user creation, the Administrator enters:
   - Full Name
   - Institutional Email
   - Role: `student`, `teacher`, or `admin`
   - Student ID (for students) or Faculty ID (for teachers)
   - Academic Department (for student/teacher; suppressed for admin)
   - **Initial Account Password** (minimum 6 characters, pre-filled with an initial secure default e.g. `Passcode123!` or custom input)
4. The server receives `POST /api/admin/users`, hashes the password with `bcryptjs`, saves the record, and records an audit log.

### 4.2 Seed Accounts with Pre-Hashed Passwords
Upon first startup or database initialization, the database is seeded with initial default accounts so existing workflows can be tested immediately:

| Email | Role | Full Name | Default Password | Initial Role Route |
|---|---|---|---|---|
| `admin@cloudclass.edu` | `admin` | System Administrator | `Passcode123!` | `/admin` |
| `pratham@cloudclass.edu` | `teacher` | Prof. Pratham Goyal | `Passcode123!` | `/teacher` |
| `vasundhara@cloudclass.edu` | `student` | Vasundhara Dixit | `Passcode123!` | `/student` |
| `aarav@cloudclass.edu` | `student` | Aarav Sharma | `Passcode123!` | `/student` |

### 4.3 Password Verification & Authentication Flow
1. **Client Submits**: `POST /api/auth/login` with `{ email, password }`.
2. **Server Validates**:
   - Query user by email (case-insensitive).
   - If user not found, reject with `401 Unauthorized` ("Invalid email or password").
   - If user status is `'banned'`, reject with `403 Forbidden` ("Account suspended by administrator").
   - Compare entered password against `password_hash` using `bcrypt.compareSync()`.
   - If password does not match, reject with `401 Unauthorized`.
3. **Session Issuance**:
   - Server returns session object: `{ token, user: { id, email, fullName, role, department, studentOrFacultyId } }`.
   - The token contains a server-verifiable signed signature (HMAC-SHA256) or session token.
4. **Authoritative Routing**:
   - The frontend accepts the user object directly from the response.
   - Role is **never read from user-editable inputs or client localStorage manipulation**.
   - The app navigates to `/${user.role}`.

### 4.4 Modernized Login Page Specification
The existing `SignIn.tsx` will be refined as follows:
- **Remove Named Identity Shortcuts**: Delete the buttons displaying individual student/teacher names (`Vasundhara`, `Aarav`, `Prof. Pratham`).
- **Role-Guided Tabs/Hints (Neutral Entry)**:
  - Provide an optional, clean segment switch: `[All Roles / Neutral] | [Student] | [Teacher] | [Admin]`.
  - Selecting a role can provide helpful context (e.g. placeholder `"student@cloudclass.edu"` vs `"instructor@cloudclass.edu"` or show recent institutional guidelines), but **never overrides the role on the server account record**.
  - If a user chooses the "Student" tab but enters `admin@cloudclass.edu` with the admin password, the server authenticates the admin and routes them to `/admin`.
- **Email & Password Input Fields**: Clear, accessible input controls with eye-toggle for password visibility.
- **Visual Design**: Retain the exact two-panel layout, the deep forest `#344E41` left brand panel, the line-drawn seal motifs, the brand logo, and the calm academic styling.

---

## 5. API Specification & Server Endpoints

All endpoints use JSON payloads and bearer tokens (`Authorization: Bearer <token>`).

### 5.1 Authentication & Session
- `POST /api/auth/login`
  - Body: `{ email, password }`
  - Returns: `{ token, user }`
- `GET /api/auth/me`
  - Headers: `Authorization: Bearer <token>`
  - Returns: Current verified user profile
- `POST /api/auth/logout`
  - Clears server/client session

### 5.2 Admin Endpoints (Restricted to `role === 'admin'`)
- `GET /api/admin/users`: List all platform users with role, department, and status
- `POST /api/admin/users`: Create new user with password hashing
- `PUT /api/admin/users/:id/role`: Update user role
- `PUT /api/admin/users/:id/status`: Toggle user active/banned status
- `POST /api/admin/courses`: Create new course and assign instructor
- `PUT /api/admin/courses/:code`: Update course metadata or instructor
- `DELETE /api/admin/courses/:code`: Remove course
- `PUT /api/admin/courses/:code/enrollments`: Update enrolled student IDs
- `GET /api/admin/audit`: Fetch immutable audit records
- `POST /api/admin/documents`: Upload institutional policy documents with attachments
- `DELETE /api/admin/documents/:id`: Purge document

### 5.3 Courses & Enrollments (Role-Filtered)
- `GET /api/courses`:
  - Student: Returns only courses where student is enrolled.
  - Teacher: Returns only courses taught by the teacher.
  - Admin: Returns all courses.

### 5.4 Assignments (Role-Filtered)
- `GET /api/assignments`:
  - Student: Returns only published assignments for enrolled courses.
  - Teacher: Returns all assignments (draft, scheduled, published) for their courses.
  - Admin: Returns all assignments.
- `POST /api/assignments`: Create draft or scheduled assignment (Teacher only).
- `PUT /api/assignments/:id`: Update assignment details, publish draft, or extend deadline.
- `DELETE /api/assignments/:id`: Delete assignment (Teacher only).
- `POST /api/assignments/:id/publish`: Immediately publish assignment to enrolled students.

### 5.5 Submissions & Grading
- `GET /api/assignments/:id/submissions`:
  - Teacher: Returns all student submissions for this assignment.
  - Student: Returns only the requesting student's own submission.
- `POST /api/assignments/:id/submit`:
  - Multipart upload containing file + student metadata.
  - Enforces deadline, late policy (`block` vs `accept_flag`), file size, and allowed extensions.
  - Stores file on disk, increments version, creates submission record.
- `PUT /api/submissions/:id/evaluate`:
  - Teacher saves draft or published grade & feedback.
- `POST /api/assignments/:id/publish-grades`:
  - Teacher bulk-publishes all evaluations for the assignment.

### 5.6 File Storage & Streaming
- `GET /api/files/:fileId`:
  - Streams binary file with authentic headers (`Content-Disposition: attachment; filename="...""`, `Content-Type`).
  - Validates access permissions: requester must be the student author, the course teacher, or an admin.

### 5.7 Institutional Policies & Acknowledgements
- `GET /api/policies/active`:
  - Returns active unacknowledged policies matching the requesting user's role.
- `POST /api/policies/:id/acknowledge`:
  - Records permanent user acknowledgement in `policy_acknowledgements`.

---

## 6. Implementation Phases & Step-by-Step Task Breakdown

### Phase 1: Backend Architecture & SQLite Service
1. **Initialize Shared Backend Engine**:
   - Create `backend/src/server.ts` providing an HTTP/REST server using Node.js standard libraries and lightweight router.
   - Implement `backend/src/lib/sqliteDb.ts` implementing `DatabaseClient` using Node's `node:sqlite` (`DatabaseSync`).
   - Create SQLite migrations running the normalized schema on startup.
   - Seed default accounts with securely hashed passwords (`Passcode123!`).
2. **Implement Password & Auth Service**:
   - Implement password hashing with `bcryptjs`.
   - Implement `/api/auth/login` verifying email & password.
   - Implement token generation and verification middleware.
3. **Implement Disk File Storage**:
   - Create directory `backend/data/uploads` with organized subdirectories (`submissions`, `briefs`, `policies`).
   - Implement multipart / stream file receiver with strict size and extension guards.
   - Implement authorized streaming download endpoint.

### Phase 2: Domain Handlers & Shared Persistence
1. **Users & Admin Management**:
   - Wire user creation to hash initial password and persist to SQLite.
   - Wire role changes, bans, and course enrollments to SQLite.
2. **Coursework & Publishing Engine**:
   - Adapt `assignments.ts` to write to SQLite.
   - Ensure a teacher publishing on Device A commits `status = 'published'` and `published_at = now()`.
   - Ensure students querying `/api/assignments` receive only published coursework for enrolled courses.
3. **Submissions & Multi-Version Files**:
   - Adapt submission handler to save file to backend disk and record version in `submission_versions`.
   - Update submission status to `late` if submitted past deadline when `accept_flag` is configured.
4. **Grading & Evaluation Isolation**:
   - Adapt evaluation handler to store grades and feedback in `evaluations`.
   - Ensure student endpoints only expose evaluations where `published_at IS NOT NULL`.

### Phase 3: Frontend Refactoring & API Integration
1. **Centralized API Client (`frontend/src/lib/api.ts`)**:
   - Implement standard `fetch` wrapper handling base URLs, JSON serialization, and auth bearer headers.
   - Configure automatic fallback/notification if the server is unreachable.
2. **Update `auth.ts`**:
   - Replace in-memory credentials with `api.login(email, password)`.
   - Persist session token in browser storage for auto-relogin upon page refresh.
   - Keep authoritative role check from API response.
3. **Update `persistentStore.ts`**:
   - Transform `persistentStore` into an asynchronous service that synchronizes with the shared backend API.
   - Provide a clear banner if operating in offline/demo mode vs live shared server mode.
4. **Update `blobStorage.ts`**:
   - Replace IndexedDB storage with direct upload to `POST /api/assignments/:id/submit` or `POST /api/admin/documents`.
   - Redirect download requests to `GET /api/files/:fileId`.

### Phase 4: UI/UX Updates & Login Refinement
1. **Modernize `SignIn.tsx`**:
   - Remove named shortcuts: remove "Vasundhara", "Aarav", "Prof. Pratham" buttons.
   - Add clean role-context tabs (`Student`, `Teacher`, `Admin`, or `Neutral`) that guide the user without forcing or bypassing role verification.
   - Bind submit button to call `authService.signIn(email, password)` with real password check.
   - Preserve the two-panel responsive layout, forest green theme, and typography.
2. **Admin User Invite Modal (`AdminPanel.tsx`)**:
   - Add **"Initial Password"** field with toggle to view/generate random passcode.
   - Pass password to backend user creation endpoint.
3. **Data Refresh & Cross-Device Consistency**:
   - Add automatic re-fetch on component mount and window focus so student views update when new coursework is published.

### Phase 5: Combined Host Setup & Multi-Device Verification
1. **Create Combined Startup Script (`start-server.bat` / `start-server.sh`)**:
   - Build frontend assets (`npm run build` -> `frontend/dist`).
   - Start Node.js server serving both API and static frontend assets on `0.0.0.0:3000`.
   - Print the local IP addresses (e.g. `http://localhost:3000` and `http://192.168.1.x:3000`) for easy multi-device connection.
2. **Execute Cross-Device Verification Scenarios**:
   - Verify Admin creates student account on Device A.
   - Verify Student logs in on Device B with entered password.
   - Verify Teacher publishes assignment on Device A; Student on Device B sees it upon refresh.
   - Verify Student submits coursework file on Device B; Teacher on Device A downloads and grades it.
   - Verify Teacher publishes grade on Device A; Student on Device B sees published marks.

---

## 7. Operational Runbook: Install, Run, Backup, & Reset

### 7.1 Prerequisites
- Node.js runtime installed (v20+ or detected v24.22.1 in workspace).
- No external PostgreSQL server, Docker, or cloud accounts required.

### 7.2 Installation & Setup
```bash
# 1. Install frontend dependencies (if not already present)
cd frontend
npm install

# 2. Build production frontend assets
npm run build
cd ..

# 3. Start unified server
npm run start:shared
# or: node backend/dist/server.js
```

### 7.3 Multi-Device Connection Instructions
1. Run `ipconfig` (Windows) or `ifconfig` (macOS/Linux) to find the host machine's Local IPv4 Address (e.g., `192.168.1.15`).
2. Start the unified server. It binds to `0.0.0.0:3000`.
3. On any computer, phone, or tablet connected to the same Wi-Fi / local network, open a web browser and navigate to:
   ```
   http://192.168.1.15:3000
   ```
4. Log in using any created or default credentials.

### 7.4 Database Backup & Restore
- **Backup**:
  Copy the database file and uploaded files folder to a secure backup directory:
  ```bash
  copy "backend\data\cloudclass.db" "backup\cloudclass_backup.db"
  xcopy /E /I "backend\data\uploads" "backup\uploads_backup"
  ```
- **Restore**:
  Replace `backend\data\cloudclass.db` and the `uploads` directory from backup, then restart the server.

### 7.5 Database Reset
To reset all data to the clean institutional baseline:
```bash
# Stop server, then run reset command:
node backend/scripts/reset-db.js
# Or delete backend/data/cloudclass.db and restart the server
```
Upon restart, the database will automatically re-run migrations and seed default courses, policies, and accounts with hashed passwords.

---

## 8. Cross-Device Verification Matrix

| Test ID | Test Scenario | Device A Action | Device B Action | Expected Result |
|---|---|---|---|---|
| **TC-01** | **Password Verification** | None | Enter `vasundhara@cloudclass.edu` with incorrect password | System rejects login with "Invalid email or password". |
| **TC-02** | **Role Authority Enforcement** | None | Log in as `admin@cloudclass.edu` while Student tab is selected | User is authenticated as `admin` and lands strictly at `/admin`. |
| **TC-03** | **Admin Account Provisioning** | Admin creates student `kavita@cloudclass.edu` with password `Passcode123!` | Kavita logs in with given credentials | Login succeeds; Kavita lands at `/student` with empty enrollments. |
| **TC-04** | **Course Enrollment Sync** | Admin enrolls Kavita into `CCP-401` | Kavita refreshes portal | Course `CCP-401` appears immediately in Kavita's Courses list. |
| **TC-05** | **Draft Coursework Privacy** | Teacher creates draft assignment "Lab 4: CloudFormation" | Student refreshes dashboard | Assignment is **NOT** visible to student (remains draft). |
| **TC-06** | **Coursework Publishing Sync** | Teacher clicks "Publish Assignment" | Student refreshes dashboard | "Lab 4: CloudFormation" appears in Student's upcoming tasks. |
| **TC-07** | **File Upload & Storage** | None | Student uploads `solution.pdf` (2.4MB) and submits | File is saved in server disk storage; submission record created. |
| **TC-08** | **Teacher Review & Download** | Teacher opens Review for Lab 4 and clicks "Download" | None | Teacher downloads the authentic `solution.pdf` originally uploaded on Device B. |
| **TC-09** | **Grade Draft Privacy** | Teacher inputs 94/100 and saves as **Draft** | Student views assignment results | Marks are hidden; student sees "Under Evaluation". |
| **TC-10** | **Grade Publication Sync** | Teacher clicks "Publish Grades" | Student refreshes results page | 94/100 and teacher feedback are now visible to student. |
| **TC-11** | **Policy Broadcast Sync** | Admin uploads institutional policy directive | Teacher and Student refresh pages | Policy modal pops up with title, description, and preview image. |
| **TC-12** | **Policy Dismissal vs Acknowledgment** | User closes without checking "I have read it" | Reloads page | Policy pops up again. When checkbox is marked and closed, it never appears again. |

---

## 9. Non-Regressive UI/UX Protections

The following design decisions ensure complete preservation of the existing look and feel:
1. **Typography & Color Tokens**: Unchanged. Deep forest `#344E41`, Lavender `#B7A7F7`, Signal Sage `#588157`, Warm Surface `#FAFAF7`.
2. **Component Reuse**: The entire React hierarchy (`AppShell`, `StudentDashboard`, `TeacherDashboard`, `TeacherReview`, `AdminPanel`, `InstitutionalPolicyModal`, `Button`, `Modal`, `Table`) is preserved intact.
3. **No Unrequested Layout Changes**: Only the named demo buttons in `SignIn.tsx` are replaced with role-neutral selection controls.
4. **No Feature Removals**: Late policies (`block` vs `accept_flag`), version tracking, assignment attachments, calendar views, and audit logging remain 100% active.

---

> [!NOTE]
> This comprehensive implementation plan is saved as `leftovers/implementation3.md`. Upon your review and approval, we will proceed systematically with the code changes across backend and frontend.

