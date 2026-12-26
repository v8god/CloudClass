# CloudClass — AI Assignment Studio & Platform Evolution
## Master Implementation Plan & Architectural Roadmap

> **Document Type:** Master Implementation Plan  
> **Status:** Draft / Updated with Navigation Shell Architecture  
> **Target Version:** CloudClass 2.0 (AI-Assisted Learning & Assessment Platform)  
> **Base Architecture:** React 19 + TypeScript + Tailwind CSS (Frontend) | Node.js Unified HTTP Server + native `node:sqlite` (Backend) | RBAC & Cryptographic Receipts  

---

## 1. Executive Summary & Architectural Understanding

This plan operationalizes the **CloudClass Master Project Vision & Future Development Specification**. CloudClass is transitioning from an institutional coursework submission portal into a comprehensive **AI-Assisted Learning, Assignment Generation, and Assessment Management Platform**.

### 1.1 Core Tenets & System Principles
1. **Existing Foundation Preservation:** The existing production stack (React 19 SPA, Node.js HTTP server, native `node:sqlite`, role-based authentication, cryptographic SHA-256 submission receipts, and the Liquid Glass design aesthetic) is preserved. No existing workflows (file upload, receipt seal, grading, institutional documents) will be broken or rewritten.
2. **Teacher Authority (Human-in-the-Loop):** AI generates, extracts, and suggests; the teacher commands, edits, configures, and decides. Every AI-generated question, section, and mark is granularly editable and regenerable.
3. **Canonical Data Representation (The Core Architecture):** PDF Question Papers and Interactive Online Assessments are **not** independent siloed formats. They are two rendering projections of a single unified canonical schema (`Assignment` → `AssignmentSection[]` → `AssignmentQuestion[]`). This guarantees lossless bidirectional conversion.
4. **Grounded Academic Generation:** AI generation must be anchored in uploaded reference materials (PDFs, PPTX, DOCX, scanned images via OCR, lecture notes) with source grounding (document ID, page/slide citations), eliminating hallucinations.
5. **Strict Institutional Security & RBAC:** Zero client-side privilege escalation. Student responses and attempt states are validated server-side. Unpublished assignments and evaluation grades remain strictly invisible to students. Teacher visibility into student rosters is restricted strictly to courses they instruct. Account bans immediately invalidate active sessions and return structured reasons on login attempts.

---

## 2. Canonical Assignment Data Model

To ensure seamless bidirectional conversion between **Interactive Online Mode** and **PDF Question Paper Mode**, the platform adopts the following canonical schema:

```
[Assignment Entity]
  │
  ├── id, course_id, title, description, instructions
  ├── delivery_mode ('pdf' | 'interactive')
  ├── status ('draft' | 'scheduled' | 'published' | 'closed')
  ├── scheduled_at, published_at, deadline_at
  ├── total_marks, passing_marks
  ├── time_limit_minutes (optional, for timed exams)
  ├── is_shuffle_questions, is_negative_marking
  │
  └── [AssignmentSection Entity] (1 to N sections)
        │
        ├── id, assignment_id, section_title, instructions
        ├── section_order, section_marks
        ├── is_compulsory (boolean)
        ├── attempt_limit (e.g., "Attempt any 3 of 5")
        │
        └── [AssignmentQuestion Entity] (1 to N questions)
              ├── id, section_id, assignment_id, question_order
              ├── question_type (12 supported types)
              ├── question_text, instructions
              ├── marks, negative_marks, difficulty ('easy' | 'medium' | 'hard')
              ├── topic_tags, learning_outcomes
              ├── options (JSON: for MCQs, multi-select, match pairs)
              ├── answer_key (JSON: correct options, exact text, or regex)
              ├── marking_rubric (Text/JSON: guidelines for subjective grading)
              ├── source_citation (JSON: document_id, filename, page_number)
              └── code_config (JSON: language, starter_code, test_cases)
```

---

## 3. Supported Question Types (The 12 Core Archetypes)

The question engine supports 12 standardized types, extensible for future needs:

| Type ID | Display Name | Auto-Gradable | Evaluator Mechanism |
|---|---|---|---|
| `mcq_single` | Single-Correct MCQ | Yes | Strict match against single correct option ID |
| `mcq_multiple` | Multiple-Correct MCQ | Yes | Set match; optional partial credit / negative marking |
| `true_false` | True / False | Yes | Boolean strict match |
| `fill_blank` | Fill in the Blanks | Yes | Normalized text / regex match (case/whitespace insensitive) |
| `one_word` | One-Word Answer | Yes | Canonical keyword match with synonyms list |
| `short_answer` | Short Answer (2–4 lines) | Hybrid | AI semantic similarity check + Teacher rubric verification |
| `long_answer` | Long Answer / Explanatory | No | Manual teacher grading with structured rubric |
| `descriptive_essay` | Descriptive & Essay | No | Manual teacher grading with multi-criteria rubric |
| `match_following` | Match the Following | Yes | Key-value pair permutation evaluation |
| `assertion_reason` | Assertion and Reason | Yes | Dual-statement logical relationship match (A, B, C, D) |
| `numerical` | Numerical Problem | Yes | Float tolerance range match (e.g. value ± margin of error) |
| `code_editor` | Code-Based Question | Hybrid | Syntax-highlighted code editor, manual or test-runner evaluation |

---

## 4. UI Shell & Navigation Architecture (Left Sidebar + Preserved Top Bar)

Per the design specification and visual layout requirements:

### 4.1 Top Glass Bar (Preserved as shown in Image 1)
The top navigation bar retains all branding and system/utility controls:
* **Left Branding Zone:**
  * CloudClass Logo & Icon with hover scale interaction.
  * Brand typography: `CloudClass` with `Cloud Portal` badge.
  * Institutional tagline: `Learn · Grow · Achieve`.
* **Center Zone:** Clean and uncluttered. Navigation pills previously in the center capsule (Image 2) are relocated to the Left-Hand Sidebar.
* **Right Control Zone:**
  * `SHARED HOST` / `OFFLINE MODE` multi-device sync indicator pill with pulse badge.
  * Authoritative Verified Security Role Badge (e.g., `Teacher`, `Student`, `Admin`) with shield icon.
  * Theme switcher toggle (`Sun`/`Moon` for Light Parchment / Night-Slate Dark mode).
  * User profile capsule showing user initials, name, and role.
  * Session Sign Out / Logout icon button.

### 4.2 Left-Hand Navigation Sidebar (Role-Based Tabs across All Portals)
The navigation tabs shown in Image 2 are relocated to a dedicated, responsive **Left-Hand Sidebar Navigation Dock** styled with the Liquid Glass design system (`glass-nav`, backdrop blur, rounded pill active states, hover transitions, and badge indicators).

This applies consistently across **all three user roles**:

#### 1. Teacher Sidebar Navigation
* 📖 **Course Assignments** (`/teacher`): Authored coursework list, creation triggers, filter by active course.
* ✨ **AI Assignment Studio** (`/teacher/studio`): *[New]* Reference material library, generation controls, multi-section question builder, bidirectional PDF converter.
* 📝 **Review Submissions** (`/teacher/review`): Submission roster with count badge, traditional PDF view & interactive grading drawer.
* 👥 **Student Directory** (`/teacher/students`): *[New]* Course-scoped student roster, academic profiles, submission stats, and evaluation status.
* 📅 **Teaching Calendar** (`/teacher/calendar`): Academic schedules, assignment deadlines, and milestone dates.

#### 2. Student Sidebar Navigation
* 📚 **My Coursework** (`/student`): Coursework hub, dual-mode assignment badges (PDF vs Interactive Online), submission triggers.
* 🎓 **Enrolled Courses** (`/student/courses`): Active course details, teacher information, room, and syllabus downloads.
* 📊 **My Results** (`/student/results`): Published grades, cryptographic receipts, teacher feedback, and score breakdowns.
* 📅 **Academic Calendar** (`/student/calendar`): Personal submission deadlines, institutional holidays, and exam dates.

#### 3. Administrator Sidebar Navigation
* 🛡️ **Audit Log** (`/admin`): Complete system audit logs with filter by event type and actor.
* 👥 **Users & RBAC** (`/admin/users`): User management with *Structured Account Banning Modal* and reactivation controls.
* 📖 **Courses & Curriculum** (`/admin/courses`): Course catalog, instructor assignments, student enrollments.
* 📂 **Document Repository** (`/admin/documents`): Institutional documents, policies, syllabus repository.
* 📈 **System Monitoring** (`/admin/monitoring`): *[New]* Assignment activity, live assessment telemetry, AI pipeline health.

---

## 5. Phase-by-Phase Implementation Roadmap

### Phase 1: Database Schema Migration & Persistence Architecture
**Objective:** Extend the native `node:sqlite` database with normalized tables supporting the canonical assignment model, reference libraries, student attempts, evaluations, and structured bans.

- **1.1 Migration Script Creation:**
  - `backend/src/migrations/002_ai_assignment_studio.sql`:
    - `reference_materials`: Metadata, file paths, extracted text, concept trees, upload status (`processing`, `indexed`, `failed`).
    - `assignment_sections`: Multi-section configuration, ordering, attempt rules (`attempt_limit`).
    - `assignment_questions`: Full configuration for the 12 question types, options, keys, rubrics, and source citations.
    - `assessment_attempts`: Student attempt metadata (started at, submitted at, time remaining, status: `in_progress`, `submitted`, `evaluated`).
    - `assessment_answers`: Student responses per question, flagged state, auto-graded marks, manual teacher marks, and per-question feedback.
    - `user_bans`: History of account bans, predefined category, custom reason text, banning admin ID, ban timestamp, and reactivation timestamp.
- **1.2 Backward Compatibility & Database Service Layer:**
  - Update `backend/src/lib/sqliteDb.ts` to execute `002` schema migrations safely without dropping existing users, courses, submissions, or evaluations.
  - Extend DB query helpers for atomic transactions (e.g., saving an entire assignment with sections and questions in a single `db.transaction`).

---

### Phase 2: UI Shell Refactor (Left Sidebar Dock & Clean Top Bar)
**Objective:** Update `AppShell.tsx` and the frontend navigation layout so the role-based tabs live in the left-hand sidebar for Teachers, Students, and Admins, while the top bar preserves branding and controls.

- **2.1 AppShell Layout Transformation:**
  - Update `frontend/src/components/layout/AppShell.tsx`:
    - Extract navigation tabs into a fixed/responsive Left Sidebar (`<aside className="w-64 glass-nav border-r border-border/80 ...">`).
    - Keep Top Bar (`<header className="sticky top-0 z-30 glass-nav ...">`) housing the logo, portal badge, and right-hand utility controls (Shared host pill, role badge, theme toggle, profile avatar, logout).
    - Provide mobile hamburger menu drawer for responsive screens.
  - Configure the full set of sidebar routes for Student, Teacher, and Admin with corresponding icons and notification badges.

---

### Phase 3: Reference Material Ingestion & Document Processing Engine
**Objective:** Enable teachers to upload multi-format educational documents, extract textual and visual content, and build a reusable reference material library.

- **3.1 Document Parser Pipeline:**
  - Support: Digital PDFs, PPTX, DOCX, TXT, scanned PDFs/Images.
  - Extraction pipeline:
    - Text extraction for digital PDF, DOCX, PPTX, and TXT using streaming buffer parsers.
    - OCR pipeline for images (PNG, JPG) and scanned documents.
    - Structure analyzer: Identifies chapters, headings, tables, bullet points, definitions, and learning outcomes.
- **3.2 Reference Material Library API:**
  - `POST /api/reference-materials/upload`: Multi-part document upload with SHA-256 integrity hash.
  - `GET /api/reference-materials`: List reusable materials by teacher and course.
  - `GET /api/reference-materials/:id`: Inspect extracted text, outline, and concept summaries.
  - `DELETE /api/reference-materials/:id`: Remove material and clean up server storage.

---

### Phase 4: AI Assignment Studio Backend & Generation Engine
**Objective:** Provide an intelligent, grounded generation API that allows teachers to generate complete assignments, sections, or single questions with source citations.

- **4.1 AI Generation Orchestrator:**
  - Pluggable AI Client interface (`backend/src/lib/ai/`):
    - Grounded generation prompt templates feeding reference document chunks, target course, topic distribution, Bloom's taxonomy level (conceptual, application, reasoning), and difficulty.
    - Strict JSON output schema enforcement using Zod validation.
    - Hallucination prevention: Forces the model to attach `source_citation: { document_id, page_or_slide, context }` to each question.
- **4.2 Assignment Authoring & Mutation Endpoints:**
  - `POST /api/ai/generate-assignment`: Generates complete multi-section assignment from reference materials and teacher parameters.
  - `POST /api/ai/regenerate-question`: Regenerates or adjusts a single question without mutating the rest of the assignment.
  - `POST /api/ai/extend-assignment`: Ingests an existing assignment ID + new prompt/materials to append sections or increase rigor.
  - `POST /api/assignments/builder`: Full CRUD for saving and updating drafts, sections, and questions.

---

### Phase 5: Dual Delivery Engine & Bidirectional Conversion
**Objective:** Support high-fidelity PDF Question Paper generation and lossless bidirectional conversion (PDF ↔ Interactive Online).

- **5.1 Academic PDF Question Paper Generator:**
  - Server-side and client-side printable PDF renderer:
    - Formal institutional header (Course Code, Title, Time Allowed, Maximum Marks, General Instructions).
    - Section-wise demarcation with instructions (e.g. "Section B: Attempt any 3").
    - Clean typography, formula spacing, question numbers, marks right-aligned.
- **5.2 Bidirectional Conversion Service:**
  - `POST /api/assignments/:id/convert`:
    - **Interactive → PDF:** Direct projection into formatted printable PDF.
    - **PDF → Interactive:** For system-authored assignments, instantly activates interactive mode using the canonical database records. For externally uploaded question PDFs, runs document OCR + AI question extractor with a verification and correction UI before saving.
- **5.3 Publication Scheduling Engine:**
  - Background task runner (`backend/src/lib/scheduler.ts`):
    - Periodically inspects `assignments` with `status = 'scheduled'` and `scheduled_at <= datetime('now')`.
    - Automatically transitions status to `'published'`, emits audit logs, and triggers student visibility.
    - Prevents destructive edits to questions if student attempts have already begun.

---

### Phase 6: Student Interactive Assessment Experience
**Objective:** Deliver a responsive, distraction-free online examination environment for students taking interactive assignments.

- **6.1 Student Assessment Interface:**
  - Header: Course details, countdown examination timer, submission status, autosave sync badge.
  - Sidebar / Drawer: Question Navigation Palette:
    - Color-coded badges: *Current*, *Answered*, *Unanswered*, *Marked for Review*.
    - Section switcher tabs with attempt requirement indicators.
  - Question Arena:
    - Responsive inputs for each question type (Radio, Checkbox, Textarea, Match Matrix, Formula/Number, Code Editor with syntax highlighting).
    - Immediate local state cache + debounced autosave (`POST /api/assessments/:attemptId/save-answer`).
- **6.2 Final Submission & Receipt:**
  - Comprehensive pre-submission review modal displaying unanswered questions and flagged items.
  - Cryptographic attempt seal upon submission.
  - Instant auto-grading of objective questions (MCQs, True/False, Fill in Blank, Match) stored securely in backend (hidden until grades are published).

---

### Phase 7: Teacher Review Expansion & Student Management Directory
**Objective:** Equip teachers with unified grading tools for both submission formats and a dedicated student directory for their courses.

- **7.1 Expanded Teacher Evaluation Interface:**
  - Dual-mode submission roster: Traditional PDF upload vs. Online Interactive attempt.
  - Interactive Attempt Review Drawer:
    - Side-by-side view: Question, Student Answer, Answer Key / Rubric.
    - Clearly segmented auto-graded scores vs. teacher manual inputs.
    - Question-wise marks input and feedback comments.
    - Draft evaluation save (`Save Draft`) vs. Final publication (`Publish Grade`).
- **7.2 Teacher Student Management Directory:**
  - Dedicated "Student Directory" tab in Teacher Sidebar.
  - Roster of all students enrolled in courses assigned to the logged-in teacher.
  - Course-level filtering dropdown.
  - Student Profile Drawer: Enrolled courses under this teacher, assignment submission status, late submissions, published grades, and pending assessments.
  - Strict backend authorization: Teachers cannot query or view students outside their assigned courses.

---

### Phase 8: Administrator Monitoring & Structured Account Banning System
**Objective:** Provide administrators with complete operational oversight and an institutional account-banning workflow.

- **8.1 Structured Account Banning System:**
  - Admin modal with predefined reasons:
    - *Violation of institutional policies*
    - *Academic misconduct*
    - *Misuse of the platform*
    - *Suspicious account activity*
    - *Repeated violations*
    - *Other (Custom explanation)*
  - `POST /api/admin/users/:id/ban` and `POST /api/admin/users/:id/unban`.
  - Immediate invalidation of all active user sessions upon banning.
  - **Banned User Login Interceptor:**
    - Authentication endpoint (`/api/auth/login`) checks user status.
    - If banned: Rejects session creation with HTTP 403 and returns structured payload:
      ```json
      {
        "error": "ACCOUNT_BANNED",
        "message": "Your account has been banned by the institutional administrator.",
        "reason": "Academic misconduct: Unauthorized collaboration on Exam 2",
        "bannedAt": "2026-11-06T02:00:00Z"
      }
      ```
    - Frontend displays the dedicated "ACCOUNT BANNED" modal with dynamic reason and administrator contact instructions.
- **8.2 Administrative Monitoring Dashboards:**
  - **Assignment Monitoring:** Total, draft, scheduled, published, breakdown by course and instructor.
  - **Assessment Monitoring:** Active live exams, student attempts in progress, completion rates, grading queue.
  - **AI Pipeline Monitoring:** Document processing metrics, token/generation successes and failures, error logs.
  - **Audit Logging:** Tamper-evident logging of reference uploads, AI generations, format conversions, scheduling, publication, student attempt start/submit, evaluations, and user bans.

---

### Phase 9: Quality Assurance, Automated Tests & Verification
**Objective:** Guarantee absolute platform reliability, prevent regressions, and verify every workflow with automated tests.

- **9.1 Test Suites:**
  - Unit & Schema tests: Verify 12 question types, validation rules, section attempt constraints.
  - Security & RBAC tests: Verify student cannot access unpublished exams or answer keys; verify teacher cannot view students from other courses; verify banned user cannot authenticate.
  - Bidirectional conversion tests: Verify Interactive → PDF → Interactive preserves all section marks, questions, and options.
  - Scheduler tests: Verify auto-publishing at exact timestamps.
- **9.2 Visual & Workflow Verification:**
  - End-to-end teacher authoring journey in AI Studio.
  - Student exam attempt journey with network disconnect / autosave test.
  - Admin ban and login rejection verification.

---

## 6. Risk Assessment & Mitigation Matrix

| Risk | Impact | Mitigation Strategy |
|---|---|---|
| Large reference files choking server memory | High | Enforce 25MB file upload limit; process documents via streaming chunking and asynchronous queue. |
| AI hallucinations in generated questions | High | Mandatory grounding in uploaded reference text; prompt requires specific citation extraction; teacher retains full manual editing control. |
| Student connection loss during online assessment | Critical | Local browser IndexedDB/LocalStorage cache of answers + debounced autosave on every selection. |
| Premature leak of answer keys to students | Critical | Answer keys and rubrics are stripped server-side before serving assignments to students; evaluation logic executes exclusively on the backend. |
| Disruption of existing PDF upload workflows | Critical | The existing `assignments` table schema remains compatible; legacy submissions continue to run through the established file storage and receipt engine. |

---

## 7. Implementation Checklist & Phased Execution Order

- [ ] **Step 1:** Review & confirmation of this updated implementation plan by the team/user.
- [ ] **Step 2:** Execute Phase 1 Database Migration (`002_ai_assignment_studio.sql`) and verify schema integrity in `backend/src/lib/sqliteDb.ts`.
- [ ] **Step 3:** Implement Phase 2 UI Shell Refactor (Left Sidebar Dock for Teacher/Student/Admin while preserving Top Bar).
- [ ] **Step 4:** Implement Phase 3 Reference Material Processing & Upload API.
- [ ] **Step 5:** Implement Phase 4 AI Generation Engine & Assignment Builder CRUD.
- [ ] **Step 6:** Implement Phase 5 Academic PDF Generator & Bidirectional Conversion.
- [ ] **Step 7:** Implement Phase 6 Student Interactive Assessment Arena with Autosave.
- [ ] **Step 8:** Implement Phase 7 Teacher Evaluation Drawer & Student Directory.
- [ ] **Step 9:** Implement Phase 8 Structured Account Banning & Admin Monitoring Dashboards.
- [ ] **Step 10:** Execute full automated Vitest test suite and end-to-end integration verification.
