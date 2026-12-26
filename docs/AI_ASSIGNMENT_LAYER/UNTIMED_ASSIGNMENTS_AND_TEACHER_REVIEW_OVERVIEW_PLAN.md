# Implementation Plan: Untimed Assignments & Teacher Review Submissions Architecture

> **Document Version:** 1.0.0  
> **Target Folder:** `docs/AI_ASSIGNMENT_LAYER/UNTIMED_ASSIGNMENTS_AND_TEACHER_REVIEW_OVERVIEW_PLAN.md`  
> **Status:** Pending User Approval (Awaiting confirmation before code modification)  
> **Branding Specification:** `CloudClass · @AgenXAI_Corp. · AI Assignment Studio`  

---

## 1. Context & Problem Statement

Based on the feedback, requirements, and reference screenshots provided by the user, two critical user experience and workflow flaws must be resolved:

### Flaw 1: Assignments Incorrectly Showing as "Timed" (Reference: Image 1)
* **Problem:** In [`AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx), when the instructor selects **"Assignment"** as the Coursework Type, the controls still display `Timed` with an active minute counter (e.g., `45` minutes).
* **Core Principle:** An **Assignment** is designed for homework, self-paced learning, and practice—it should **never** be timed. Only **Test / Exam** mode should have timed countdown limits.
* **Expected Behavior:** Selecting "Assignment" must automatically and permanently set the coursework to **"Untimed"**, lock/hide the minutes input, display a clear *"Untimed (Practice Mode)"* indicator, and ensure that students taking the assignment do not face an intimidating countdown timer.

---

### Flaw 2: "Review Submissions" Lacks an "All Assignments" Overview & Global Feed (References: Image 2 & Image 3)
* **Problem:** In [`TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx), opening the "Review Submissions" tab currently forces the instructor immediately into reviewing a single selected assignment via a dropdown (Image 2). The teacher cannot see:
  1. A high-level overview of all assignments with their submission progress.
  2. The number of students who have submitted vs. those who have **not** submitted.
  3. A global, unified feed of all incoming submissions irrespective of which assignment they belong to.
* **Expected Behavior:**
  1. **"All Assignments" must be the default view** when navigating to the Review Submissions tab.
  2. Assignments must be rendered in structured **Blocks / Cards** (modeled directly on the student coursework cards in Image 3).
  3. On each assignment card, show dual live metrics:
     * **Submitted Count (in Green):** e.g., `● 18 Submitted`
     * **Not Submitted Count (in Red):** e.g., `● 6 Not Submitted`
  4. Provide an option/tab to view **"All Submissions"** in a single unified table/feed across all assignments.
  5. Clicking an assignment block seamlessly drills down into that assignment's detailed grading view, with a clear *"← Back to All Assignments"* button.

---

## 2. Visual Architecture & Wireframes

### A. AI Studio Generation Parameters (Left Panel)

```
┌────────────────────────────────────────────────────────┐
│ GENERATION PARAMETERS                        Grounded  │
├────────────────────────────────────────────────────────┤
│ Coursework Type                                        │
│  [  Assignment (Practice)  ]   [   Test / Exam (Timed)  ]│
├────────────────────────────────────────────────────────┤
│ Target Student Class                                   │
│  [ Undergraduate (1st - 2nd Year)                    ▼]│
├────────────────────────────────────────────────────────┤
│ Delivery Mode                    Time Limit            │
│  [ Interactive Online      ▼]    [ Untimed (Practice) ]│
│                                  (Countdown disabled)  │
└────────────────────────────────────────────────────────┘
```
*When "Test / Exam" is selected, the Time Limit switches to: `[ Timed | Untimed ] [ 45 mins ]`.*

---

### B. Teacher Review Submissions: Default "All Assignments" View

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  Review Submissions                                                                          │
│  Track student submissions, grade online assessments, and review uploaded coursework         │
│                                                                                              │
│  [ All Assignments (Blocks) ]   [ All Submissions (Unified Feed) ]                           │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│  GRID OF ASSIGNMENT BLOCKS (Modeled on Image 3):                                             │
│                                                                                              │
│  ┌──────────────────────────────────────────────────┐  ┌───────────────────────────────────┐ │
│  │ CCP-401  [Online Exam]                           │  │ CCP-401  [Assignment · Untimed]   │ │
│  │                                                  │  │                                   │ │
│  │ Assessment 1: Cloud Architecture, Security & IAM │  │ Lab 3: Serverless Microservices   │ │
│  │ Comprehensive evaluation of IAM JSON policies,   │  │ Implement RESTful endpoints       │ │
│  │ VPC peering topologies, and stateful firewalls.  │  │ backed by Node.js AWS Lambda...   │ │
│  │                                                  │  │                                   │ │
│  │ ──────────────────────────────────────────────── │  │ ───────────────────────────────── │ │
│  │ SUBMISSION STATUS METRICS:                       │  │ SUBMISSION STATUS METRICS:        │ │
│  │ [ ● 20 Submitted ]  (Green)                      │  │ [ ● 18 Submitted ]  (Green)       │ │
│  │ [ ● 4 Not Submitted ] (Red)                      │  │ [ ● 6 Not Submitted ] (Red)       │ │
│  │ Total Enrolled: 24 Students                      │  │ Total Enrolled: 24 Students       │ │
│  │                                                  │  │                                   │ │
│  │ ──────────────────────────────────────────────── │  │ ───────────────────────────────── │ │
│  │ ⏰ Due Fri, 14 Nov, 11:59 pm    [ Review (20) → ]│  │ ⏰ Overdue by 3d  [ Review (18) → ]│ │
│  └──────────────────────────────────────────────────┘  └───────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### C. Teacher Review Submissions: "All Submissions" Unified Feed View

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│  [ All Assignments (Blocks) ]   [ All Submissions (Unified Feed) ]                           │
│                                                                                              │
│  [ Search student, assignment or course... ]  Filter: [ All Courses ▼ ] [ Status: All ▼ ]     │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│  Student              Course & Assignment               Mode     Submitted At     Status    │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│  Vasundhara Dixit     CCP-401 · Assessment 1 (Online)   Online   Today, 02:45 pm  [Graded]  │
│  Aarav Mehta          CCP-401 · Lab 3: Serverless (PDF) PDF      Yesterday        [Pending] │
│  Rohan Sharma         SEC-302 · Lab 2: IAM Least-Priv   PDF      04 Nov, 11:10 am [Draft]   │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Component Plan of Action

### Phase 1: AI Assignment Studio & Interactive Arena Untimed Logic
1. **[`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx):**
   * Update `setCourseworkType`:
     * When switched to `'assignment'`:
       * Set `isTimed = false`.
       * Set `timeLimitMinutes = 0`.
       * Render the Time Limit pill strictly as:
         ```tsx
         <div className="px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono font-medium text-text-muted flex items-center gap-1.5">
           <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
           <span>Untimed (Practice Mode)</span>
         </div>
         ```
       * Completely hide the numeric minutes input box when `courseworkType === 'assignment'`.
     * When switched to `'exam'`:
       * Set `isTimed = true`.
       * Default `timeLimitMinutes = 45`.
       * Provide the `Timed / Untimed` toggle and number input as normal.
   * Update canonical save payload (`api.saveCanonicalAssignment`) to ensure `is_timed: courseworkType === 'exam' && isTimed` and `time_limit_minutes: isTimed ? timeLimitMinutes : 0`.

2. **[`frontend/src/pages/InteractiveAssessment.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/InteractiveAssessment.tsx):**
   * Check if `assessment.isTimed === false` or `timeLimitMinutes <= 0` or `courseworkType === 'assignment'`.
   * If untimed:
     * Replace the countdown timer clock (`43:59`) with a serene *"Self-Paced Practice"* or *"Untimed"* indicator.
     * Disable the auto-submit countdown timeout.
   * If timed:
     * Retain the existing ticking countdown clock.

3. **[`frontend/src/components/domain/PdfQuestionPaper.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/components/domain/PdfQuestionPaper.tsx):**
   * Display `Time Allowed: Untimed (Self-Paced Practice)` when `timeLimitMinutes === 0` or untimed.

---

### Phase 2: Teacher Review Submissions Architecture Refactor
1. **[`frontend/src/pages/TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx):**
   * **View Modes:** Introduce three distinct view states:
     ```typescript
     type ReviewViewMode = 'all_assignments' | 'all_submissions' | 'single_assignment';
     ```
   * **Default State:**
     * `viewMode` defaults to `'all_assignments'`.
     * If an `assignmentId` was explicitly passed via navigation (e.g. clicking "Review" on a specific card from the main dashboard), `viewMode` opens `'single_assignment'`.
     * Otherwise, the page renders the **All Assignments Blocks Grid** by default.

2. **Roster & Submission Counting Engine:**
   * Fetch full student roster via `api.getTeacherStudents()`.
   * For each assignment in `assignments`:
     * **Enrolled Students:** Filter students enrolled in `assignment.courseCode` (or total active students if universal course).
     * **Submitted Students:**
       * For PDF: Count unique `s.studentId` from `submissions.filter(s => s.assignmentId === assignment.id)`.
       * For Online: Count unique `a.student_id` from `interactiveAttempts.filter(a => a.assignment_id === assignment.id && a.status !== 'in_progress')`.
       * Total submitted = unique student IDs across both sources.
     * **Not Submitted Students:**
       * `notSubmittedCount = Math.max(0, enrolledStudentsCount - totalSubmittedCount)`.

3. **Assignment Card Component (`AssignmentReviewCard`):**
   * Structured directly like the student card in Image 3:
     * Header: Course Code badge (`CCP-401`), Delivery Mode badge (`Online Exam`, `Online Assignment`, `PDF Upload`).
     * Title: Bold serif title (`assignment.title`).
     * Description: Truncated 2-line summary.
     * **Metrics Bar on Same Card:**
       * **Green Pill:**
         `<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">● {submittedCount} Submitted</span>`
       * **Red Pill:**
         `<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800">● {notSubmittedCount} Not Submitted</span>`
     * Footer:
       * Left: `<DeadlineLabel deadlineAt={assignment.deadlineAt} />`
       * Right: `<Button onClick={() => openSingleAssignment(assignment.id)}>Review Submissions ({submittedCount}) →</Button>`

4. **"All Submissions" Unified Feed View:**
   * Tab placed at the top next to "All Assignments".
   * Compiles an aggregated list of every submission:
     * Combines PDF submissions (`submissions`) and Online Exam attempts (`interactiveAttempts`).
     * Columns:
       * **Student Name & Email**
       * **Course & Assignment Title**
       * **Delivery Type** (PDF file vs. Online Attempt)
       * **Submission Timestamp**
       * **Status Badge** (`Graded` with score, `Draft`, or `Pending Review`)
       * **Action:** Direct button to grade or inspect.
   * Search input to quickly find submissions by student name or assignment title.

5. **Drilldown Single Assignment Review View:**
   * When an assignment block is clicked:
     * Switches `viewMode` to `'single_assignment'`.
     * Shows a prominent header button: `← Back to All Assignments`.
     * Renders the full dual-tab review (PDF Uploads & Online Exams) with the live evaluated total counter and grading drawer.
     * Dropdown quick-switcher remains available in the header.

---

### Phase 3: Backend & API Enhancements (if required)
1. **[`backend/src/server.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/server.ts):**
   * Ensure `GET /api/teacher/attempts` returns student details (`fullName`, `email`, `submitted_at`, `status`) to avoid client-side joins.
   * Verify that canonical assignment creation properly stores `coursework_type` and `is_timed`.

---

## 4. Verification & Testing Strategy

1. **Automated Backend Testing:**
   * Run `npm test --prefix backend` to ensure all 105 tests remain green and add coverage for `is_timed = false` assignments.
2. **Frontend Build Verification:**
   * Run `npm run build --prefix frontend` to ensure zero TypeScript errors or missing imports.
3. **Manual Browser Walkthrough:**
   * **Test 1:** Open AI Assignment Studio $\to$ toggle "Assignment" $\to$ verify Time Limit shows "Untimed (Practice Mode)" with no minute box.
   * **Test 2:** Generate and publish the untimed assignment $\to$ take it as student $\to$ confirm no countdown timer appears.
   * **Test 3:** Navigate to "Review Submissions" in Teacher portal $\to$ verify landing on "All Assignments" grid by default.
   * **Test 4:** Check each assignment block $\to$ confirm Green Submitted count and Red Not Submitted count are accurate.
   * **Test 5:** Switch to "All Submissions" tab $\to$ verify unified list across all assignments.
   * **Test 6:** Click "Review Submissions" on an assignment block $\to$ verify seamless drilldown and "Back to All Assignments" navigation.

---

## 5. File Modification Checklist

| File | Changes |
| :--- | :--- |
| [`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx) | Enforce Untimed mode for Assignments; hide minutes input; reactive state switch. |
| [`frontend/src/pages/TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx) | Make "All Assignments" default; render blocks grid with Green/Red counts; add "All Submissions" feed; add drilldown & back navigation. |
| [`frontend/src/pages/InteractiveAssessment.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/InteractiveAssessment.tsx) | Replace countdown clock with Untimed Practice badge when `isTimed === false`. |
| [`frontend/src/components/domain/PdfQuestionPaper.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/components/domain/PdfQuestionPaper.tsx) | Header shows "Untimed" for practice assignments. |
| [`backend/src/server.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/server.ts) | Ensure teacher attempts & submissions endpoints return consistent metadata. |

---

## 6. Approval Gate

> [!IMPORTANT]
> **No code changes will be applied until you approve this implementation plan.**  
> Please review the plan above. Once you confirm, we will immediately execute the step-by-step changes, test end-to-end, and deliver the verified result.

