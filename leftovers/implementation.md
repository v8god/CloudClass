# CloudClass Implementation Plan (implementation.md)

This document outlines the systematic, phased implementation plan to resolve all diagnosed issues, upgrade the user experience with modern liquid glass aesthetics and the specified color palette, and implement all requested features across the CloudClass portal.

---

## 1. Architecture & Design System Overview

```mermaid
graph TD
    subgraph UI_Layer [Frontend Layer - React 19 + TypeScript + Vite]
        AppShell[AppShell & Liquid Glass Canvas]
        Logo[Brand Logo Integration logo.png]
        PaletteTokens[Curated Color Palette Tokens]
        StudentViews[Student Views: Dashboard, Assignments, Calendar, Courses, Results, Profile]
        TeacherViews[Teacher Views: Dashboard, Review, Calendar, Course Management, Profile]
        AdminViews[Admin Views: Users & RBAC, Courses, Document Repository, Audit Logs]
    end

    subgraph Persistence_Layer [Browser Persistence Engine]
        IDB[(IndexedDB: Real File Blob Store)]
        LStore[(LocalStorage: Assignments, Submissions, Users, Courses, Audits)]
    end

    subgraph AWS_Cloud_Layer [Target AWS Serverless Backend]
        APIGW[Amazon API Gateway HTTP API]
        Lambda[AWS Lambda Route Handlers]
        S3Bucket[Amazon S3 Private Submissions Bucket]
        Cognito[Amazon Cognito User Pool]
        RDS[Amazon RDS PostgreSQL]
    end

    UI_Layer --> Persistence_Layer
    Persistence_Layer -.->|Production Deployment| AWS_Cloud_Layer
```

---

## 2. Core Implementation Phases

### Phase 1: Brand Logo & Liquid Glass Aesthetic Overhaul
* **Logo Asset Deployment:**
  * Copy `logo.png` into `frontend/public/logo.png` and `frontend/src/assets/logo.png`.
  * Update `AppShell.tsx`, `SignIn.tsx`, and `index.html` to display the high-resolution logo.
* **Palette Token Integration (`tokens.css` & `tailwind.config.js`):**
  * `--color-palette-deep: #344E41` (Deep Slate Forest)
  * `--color-palette-sage: #AEB8A0` (Soft Sage)
  * `--color-palette-lavender: #B7A7F7` (Pastel Lavender)
  * `--color-palette-mist: #F3EEFF` (Light Misty Lavender)
  * `--color-palette-cream: #FAF7F0` (Warm Cream / Linen)
* **Liquid Glass Background & Glassmorphic Utilities:**
  * Implement an ambient animated liquid mesh gradient background (`liquid-glass-mesh`).
  * Add glassmorphic utility classes:
    * `glass-card`: `backdrop-blur-xl bg-surface/75 border border-white/40 shadow-glass rounded-xl`
    * `glass-header`: `backdrop-blur-md bg-surface/80 border-b border-white/20`
  * Replace sharp boxy borders with soft, modern radii and specular inner glows.

---

### Phase 2: Client Persistence Engine (IndexedDB + LocalStorage)
* **Objective:** Ensure submissions, files, grades, and custom assignments never vanish on page reload.
* **File Blob Storage (`frontend/src/lib/blobStorage.ts`):**
  * Implement an IndexedDB wrapper (`ccp_file_store`) storing actual uploaded `File` and `Blob` instances keyed by `s3Key` or `submissionId`.
  * Expose `saveFileBlob(key, file)` and `getFileBlob(key): Promise<Blob>`.
  * Provide helper `triggerBrowserDownload(blob, filename)` to initiate genuine browser downloads.
* **Metadata Persistence (`frontend/src/lib/storage.ts`):**
  * Persist `assignments`, `submissions`, `users`, `courses`, and `auditLogs` in `localStorage`.
  * Rehydrate application state on page reload with fallback to initial seed data.

---

### Phase 3: Student Experience Upgrades & Bug Fixes
* **Next Due Priority Algorithm (`StudentDashboard.tsx`):**
  * Filter for published assignments where the student has not yet submitted.
  * Sort by `deadlineAt` ascending (earliest deadline first).
  * If all are submitted, select the nearest active coursework and display a "Submitted" badge.
* **Dynamic Action Buttons & Badges:**
  * Change the generic `"Open"` button on submitted cards to `"Submit Revision"` / `"Another Submission"`.
  * Display version tags (`v1`, `v2`, etc.) and submission status (`Submitted`, `Late`, `Graded`).
* **Real File Download Integration:**
  * In `AssignmentDetail.tsx`, wire the "Download Submitted Version" button to retrieve the real file blob from `IndexedDB` and trigger a browser download.
* **Grade Results Verification (`StudentResults.tsx`):**
  * Ensure user IDs are strictly aligned (`currentUser.id`) so published evaluations are immediately visible.
* **Enrolled Courses & Instructors View:**
  * Add a `"My Courses"` view showing course codes, titles, assigned faculty members, contact details, and credit weighting.

---

### Phase 4: Teacher Dashboard Enhancements
* **"Cancel Creation" Redesign (`TeacherDashboard.tsx`):**
  * When `isCreating === true`, change button styling to danger red (`bg-red-600 hover:bg-red-700 text-white`).
  * Replace the `Plus` icon with `Ban` / `CircleSlash` from `lucide-react` (matching Image 3).
* **Draft Management:**
  * In the assignments roster, add **"Edit Draft"** and **"Publish Draft"** buttons for any draft assignment.
  * Allow teachers to resume authoring drafts with all inputs pre-filled.
* **Deadline Extension Modal:**
  * Add an **"Extend Deadline"** action on active assignments allowing instructors to select a new date/time with automatic audit logging (`DEADLINE_EXTENDED`).
* **Assignment Brief File Attachments:**
  * Add a file dropzone in the assignment creation/edit modal for instructors to attach PDF or image briefs.
  * Store attachments in `IndexedDB` and display them in `AssignmentDetail.tsx` under an **"Instructor Attachments"** card for student download.
* **Scheduled Assignment Publishing:**
  * Add a publication mode selector: "Publish Immediately", "Save Draft", or "Schedule for Later".
  * If scheduled, provide a `publishAt` datetime-local picker.

---

### Phase 5: Role-Specific Academic Calendars (Distinct for Student vs Teacher)
* **Student Academic Calendar (`/student/calendar`):**
  * **Focus:** Student submission milestones, pending deadlines, verified receipts, and published grade release dates.
  * **Key Indicators & Filters:**
    * 🔴 **Due Soon / Imminent Deadlines:** High-priority warnings for assignments due within 48h.
    * 🟢 **Submitted & Verified Work:** Shows submission timestamps and version receipts (`v1`, `v2`).
    * 🟣 **Grade & Feedback Releases:** Marks the exact dates when instructors published official evaluations.
    * ⚪ **Future Coursework Unlocks:** Shows when upcoming assignments become available for submission.
  * **Interactive Action:** Clicking a date opens a quick drawer to **"Submit Assignment"**, view the **Receipt Seal**, or inspect **Grades & Rubric Feedback**.
  * **Filter:** Filter by enrolled courses (e.g. `CCP-401`, `SEC-302`).

* **Teacher Academic Calendar (`/teacher/calendar`):**
  * **Focus:** Course schedule orchestration, scheduled publication releases, submission collection cutoffs, and grading workflow milestones.
  * **Key Indicators & Filters:**
    * 🟣 **Scheduled Assignment Releases:** Exact date/time when scheduled drafts will automatically unlock for students.
    * 🔴 **Submission Deadlines & Cutoffs:** Alerts showing total submissions received vs expected class roster (e.g. "38/42 received").
    * 🟠 **Grading Windows & Pending Reviews:** Reminders for ungraded student submissions with remaining draft counts.
    * 🟢 **Evaluation Publication Milestones:** Dates when batch grades were published to the class.
  * **Interactive Action:** Clicking an event gives one-click shortcuts to **"Open Review Submissions"**, **"Extend Assignment Deadline"**, or **"Publish Scheduled Release Early"**.
  * **Filter:** Filter by courses instructed.

---

### Phase 6: Admin Superuser Governance Hub & Document Center
* **User Accounts & RBAC Governance (`AdminPanel.tsx`):**
  * Make `+ Invite New User` fully functional with an invite modal (Name, Email, Role, Student/Faculty ID).
  * Add a **Role Designation Dropdown** on each user row to promote/demote between Student, Teacher, and Admin.
  * Add a **Ban / Unban Account Toggle** to suspend or reinstate users.
* **Course & Curriculum Management:**
  * Make `+ Add Course` fully functional with a modal (Course Code, Title, Department, Instructor assignment, capacity).
  * Link top navbar headers (`Management & Audit`, `Users & Roles`, `Courses & Enrollments`) to switch the active Admin tabs.
* **Admin Document Center:**
  * Provide an all-documents table displaying student submissions, teacher briefs, and institutional notices.
  * Actions: Preview / Download any document, Upload institutional document, Purge / Delete document with audit trail.

---

### Phase 7: Individual Profile Panel & Session Isolation
* **User Profile Panel (`frontend/src/pages/UserProfile.tsx`):**
  * Accessible by clicking the user avatar in the top navigation bar.
  * Displays: Full Name, Institutional Email, Role / Designation, Cognito Sub / Student ID, Enrolled / Instructed Courses, and Account Status.
* **Session Guarding & Clean RBAC Routing:**
  * Remove the client-side dev role-switcher from standard viewing mode.
  * Authenticate users individually via `SignIn.tsx`.
  * Isolate views so Students only access Student routes, Teachers access Teacher routes, and Admins access Governance routes.

---

### Phase 8: Verification & Automated Testing
* **Backend Vitest Suite:** Verify all 88 unit and integration tests continue to pass (`npm.cmd test`).
* **Frontend Bundle Build:** Validate `npm.cmd run build` with zero TypeScript errors.
* **End-to-End Workflow Verification:**
  1. Student logs in -> views prioritized Next Due assignment -> uploads a real PDF file.
  2. Browser reloads -> verify submission persists.
  3. Teacher logs in -> downloads student's PDF file -> assigns grade and saves as draft.
  4. Teacher publishes grade -> student logs in and views grade in My Results.
  5. Teacher extends deadline and attaches assignment brief image -> student downloads image.
  6. Calendar displays all deadlines and submissions.
  7. Admin invites user, changes designation, and inspects Document Center.
