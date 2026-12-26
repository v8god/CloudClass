# CloudClass AI Assignment Studio: Expansion & Refinement Plan

**Document Version:** 2.0.0  
**Target Architecture:** CloudClass Liquid Glass Academic Platform  
**Target Directory:** `docs/AI_ASSIGNMENT_LAYER`  
**Author:** Google DeepMind Advanced Agentic Coding Team  
**Branding Reference:** `CloudClass · @AgenXAI_Corp. · AI Assignment Studio`  

---

## 1. Executive Summary & Problem Understanding

Based on comprehensive analysis of the user feedback and the three reference images, this document establishes the complete architectural diagnosis, technical understanding, and phase-by-phase implementation plan.

### Core Problems Identified

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 PROBLEM MATRIX                                         │
├──────────────────────────┬─────────────────────────────────────┬───────────────────────┤
│ Domain                   │ Observed Defect                     │ Required State        │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 1. Dark Mode Arena       │ Visual imbalance, tight input boxes,│ Polished dark glass,  │
│    (Reference Image 1)   │ palette misalignments               │ seamless grid layout  │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 2. PDF Export            │ "Print / Save as PDF" does not      │ Direct .pdf file      │
│    (Reference Image 2)   │ trigger an automatic file download  │ generator & download  │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 3. AI Grounding Engine   │ Generator outputs static AWS mocks  │ Dynamic generation on │
│    (Reference Image 3)   │ regardless of topic or document     │ ANY topic or document │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 4. Pre-Generation        │ Missing Test vs Assignment format,  │ Full pre-generation   │
│    Studio Controls       │ Timed vs Untimed toggle             │ configuration panel   │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 5. Section Constraints   │ Cannot enforce compulsory sections  │ Teacher-configurable  │
│    & Attempt Limits      │ or limit optional question attempts │ attempt limit rules   │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 6. In-Studio Editor      │ Options (A, B, C, D) are read-only  │ Full inline editor for│
│                          │ badges that cannot be edited        │ questions and options │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 7. Submissions Sync      │ Submitted tests do not appear in    │ Unified bidirectional │
│                          │ student panel or teacher review     │ DB & UI sync pipeline │
├──────────────────────────┼─────────────────────────────────────┼───────────────────────┤
│ 8. Global Branding       │ Outdated footer text                │ Replace with exact    │
│                          │                                     │ @AgenXAI_Corp. brand  │
└──────────────────────────┴─────────────────────────────────────┴───────────────────────┘
```

---

## 2. Technical Diagnosis & Architectural Understanding

### A. Dark Mode Test Arena (Reference Image 1)
- **Root Cause:** The `InteractiveAssessment.tsx` page has disparate container margins, rigid badge borders, and standard input boxes that do not blend with the dark liquid glass background (`#14201A` / `#1B2C23`).
- **Remedy:**
  1. Optimize dark mode container padding, grid distribution, and card heights so the question container and palette card fit cleanly side by side.
  2. Implement refined dark input styles (`bg-[#18261E] border-[#2C4436] focus:border-[#5DD99F]`) for Fill in the Blank, One Word, Numerical, and Subjective responses.
  3. Ensure the question palette badges use the requested bright colors across light and dark modes:
     - **Answered:** Bright Green (`#22C55E`)
     - **Flagged for Review:** Sky Blue (`#0EA5E9`)
     - **Unanswered (Visited):** Bright Red (`#EF4444`)
     - **Unvisited:** Muted glass container (`bg-surface/50 border-border`)
  4. Ensure the Pre-Submission Confirmation modal is 100% opaque (`bg-[#FAF7F0] dark:bg-[#1B2C23] opacity-100`).

### B. Save & Print PDF File Download (Reference Image 2)
- **Root Cause:** `PdfQuestionPaper.tsx` currently only invokes `window.print()`. In sandboxed browsers or webviews, this may be ignored or blocked, and it does not trigger an actual `.pdf` file download.
- **Remedy:**
  1. Integrate a client-side vector/canvas PDF downloader or clean printable blob generator that compiles the complete question paper—including institutional headers, course metadata, general instructions, section dividers, questions, and mark distributions.
  2. Clicking **"Download PDF"** instantly downloads a structured `.pdf` file named `<CourseCode>_<AssignmentTitle>.pdf` directly to the user's computer.
  3. Keep `window.print()` as a secondary "Print Directly" option.

### C. Contextual AI Generation & Pre-Generation Controls (Reference Image 3)
- **Root Cause:** In `backend/src/lib/ai/aiGenerator.ts`, question synthesis was hardcoded to AWS IAM and VPC questions. When the teacher enters a topic such as `"digitl art"`, `"Operating Systems"`, or `"Organic Chemistry"`, the engine ignored the prompt and generated AWS questions.
- **Remedy:**
  1. Build a dynamic grounded synthesis engine that inspects `params.topic` and extracts text from selected `reference_materials`.
  2. Extract key terms, generate topic-specific stems, and produce authentic questions across all 12 archetypes.
  3. Before generation starts, provide the teacher with pre-generation controls:
     - **Coursework Format:** `Test / Exam` vs `Assignment`
     - **Time Limit:** `Timed` (slider/input in minutes) vs `Untimed / No Time Limit`
     - **Delivery Mode:** `Interactive Online Test` vs `Downloadable PDF Assignment`

### D. Section Customization & Compulsory vs. Optional Rules
- **Requirements:**
  1. Teacher can add, delete, and reorder sections.
  2. Teacher can edit the section name (e.g., `Section A: Foundations`) and section instructions.
  3. Teacher can configure section attempt rules:
     - **Compulsory:** All questions in the section are required (`attemptLimit = null` or `questions.length`). Students cannot skip questions without penalty.
     - **Optional:** Teacher sets the maximum number of questions a student can attempt (e.g., "Attempt any 3 of 5 questions").
  4. In `InteractiveAssessment.tsx`, if a student reaches the section attempt limit, the system alerts them and prevents selecting additional answers until an earlier answer in that section is cleared.

### E. In-Studio Question & Option Full Editor
- **Requirements:**
  1. Teacher can click and edit the question statement.
  2. For MCQ Single, MCQ Multiple, and Assertion Reason questions, each option `(A)`, `(B)`, `(C)`, `(D)` is an editable text field.
  3. Teacher can toggle the correct answer key with a single click.
  4. Teacher can add a new option or remove an option.
  5. Teacher can modify question marks, instructions, and difficulty.

### F. Submissions & Attempt Synchronization
- **Root Cause:** Interactive test completions were stored in `assessment_attempts` and `assessment_answers`, but were not automatically synchronized to the canonical `submissions` and `evaluations` tables that `StudentDashboard.tsx` and `TeacherReview.tsx` query.
- **Remedy:**
  1. On test submission (`/api/assessments/:attemptId/submit`), automatically upsert records in `submissions`, `submission_versions`, and `evaluations`.
  2. Run automatic database synchronization on server startup (`syncAttemptsToSubmissions`) so existing attempts are converted into recognized submissions.
  3. Ensure `StudentDashboard.tsx` recognizes submitted interactive tests in the "Submitted" tab with proper status badges.
  4. Ensure `TeacherReview.tsx` displays all coursework submissions and interactive attempts with full grading rubrics and question-by-question responses.

### G. Footer Branding Update
- **Target:** In `frontend/src/components/layout/AppShell.tsx`:
  - Replace: `"CloudClass · Liquid Glass Aesthetic · AI Assignment Studio Enabled"`
  - With: `"CloudClass · @AgenXAI_Corp. · AI Assignment Studio"`

---

## 3. Implementation Plan (Phase by Phase)

```mermaid
flowchart TD
    P1["Phase 1: Footer Branding & Global Constants"] --> P2["Phase 2: Dark Mode Test Arena Refinement"]
    P2 --> P3["Phase 3: Direct PDF Generation & Download Engine"]
    P3 --> P4["Phase 4: Dynamic Grounded AI Generation Engine"]
    P4 --> P5["Phase 5: Pre-Generation Studio Controls & Section Rules"]
    P5 --> P6["Phase 6: In-Studio Full Question & Option Editor"]
    P6 --> P7["Phase 7: Submissions & Attempt Bidirectional Sync"]
    P7 --> P8["Phase 8: End-to-End Test Suite Verification"]
```

### Phase 1: Global Branding & Footer Update
- Update `frontend/src/components/layout/AppShell.tsx` line 606 to `"CloudClass · @AgenXAI_Corp. · AI Assignment Studio"`.
- Ensure consistent styling across light and dark modes.

### Phase 2: Dark Mode Test Arena Visual Fit & Attempt Limit Validation
- Update `frontend/src/pages/InteractiveAssessment.tsx`:
  - Refine grid layout with responsive max-width, balanced columns, and clean gaps.
  - Enhance input styles for dark mode with subtle background borders and clear active states.
  - Add section attempt limit enforcement:
    - Track `answeredCountBySection`.
    - If `!section.isCompulsory` and `section.attemptLimit` is set, block answering more than the limit and display a helpful notice: *"Section limit reached (max X questions). Please clear an earlier answer to select this one."*
  - Ensure palette badges strictly follow the color hierarchy:
    - Answered: Bright Green `#22C55E`
    - Flagged: Sky Blue `#0EA5E9`
    - Unanswered (Visited): Bright Red `#EF4444`
    - Unvisited: Muted surface with subtle hover.
  - Keep the submit confirmation modal 100% opaque.

### Phase 3: Direct PDF Generation & File Download
- Update `frontend/src/components/domain/PdfQuestionPaper.tsx`:
  - Implement a client-side PDF document compiler that builds a standalone printable academic document.
  - Add a primary **"Download PDF"** button that creates and triggers an immediate download of `<CourseCode>_<Title>.pdf`.
  - Maintain the secondary **"Print / Save via Dialog"** button using `window.print()`.

### Phase 4: Dynamic Topic-Grounded AI Generation Engine
- Update `backend/src/lib/ai/aiGenerator.ts`:
  - Remove hardcoded AWS question arrays.
  - Read `params.topic` and parse text from `primaryDoc.extracted_text`.
  - Implement dynamic synthesis templates for any subject (e.g. Digital Art, Computer Science, Biology, History, Mathematics).
  - Dynamically construct questions matching Bloom's taxonomy and chosen difficulty level.
  - Generate corresponding source citations referencing the uploaded document.

### Phase 5: Pre-Generation Controls & Section Rule Configuration
- Update `frontend/src/pages/AiAssignmentStudio.tsx`:
  - Add pre-generation controls to the left parameter panel:
    - **Coursework Type:** Radio or capsule switcher (`Test / Exam` vs `Assignment`).
    - **Time Limit Mode:** Toggle `Timed` (with minute input) vs `Untimed / No Limit`.
    - **Delivery Mode:** Switcher (`Interactive Online` vs `Downloadable PDF`).
  - Add section management controls:
    - **Add Section** / **Delete Section** / **Reorder**.
    - Editable Section Title & Instructions.
    - **Compulsory Toggle:** When enabled, all questions must be answered.
    - **Attempt Limit Input:** When optional, teacher sets max allowed attempts.

### Phase 6: In-Studio Full Question & Option Editor
- In `frontend/src/pages/AiAssignmentStudio.tsx`:
  - Question statement editable via auto-resizing textarea.
  - For MCQ Single and Multiple questions:
    - Each option has an editable input field.
    - Radio/checkbox to set or toggle which option is marked as correct.
    - Add Option `(+)` and Delete Option `(x)` buttons.
  - Direct editing for question marks, difficulty badge, and instructions.

### Phase 7: Submissions & Attempt Synchronization Pipeline
- Update `backend/src/server.ts`:
  - Invoke `syncAttemptsToSubmissions()` at server startup.
  - When a student completes an interactive assessment, upsert into `submissions`, `submission_versions`, and `evaluations`.
- Update `frontend/src/pages/TeacherReview.tsx`:
  - Ensure assignment selector includes newly generated assignments.
  - Automatically load interactive attempts and traditional submissions.
  - Display full student responses, auto-graded marks, and manual grading overrides.
- Update `frontend/src/pages/StudentDashboard.tsx`:
  - Ensure submitted interactive assessments display the `Submitted` badge and appear under the "Submitted" filter.

### Phase 8: Verification & Automated Test Suite
- Run all 105 backend tests via `npm test --prefix backend`.
- Build frontend via `npm run build --prefix frontend`.
- Test cross-device workflow and verify database state integrity.

---

## 4. Expected User-Facing Changes

| Location | Before | After |
|---|---|---|
| **Footer** | `CloudClass · Liquid Glass Aesthetic · AI Assignment Studio Enabled` | `CloudClass · @AgenXAI_Corp. · AI Assignment Studio` |
| **Dark Mode Arena** | Misaligned columns, dull inputs, cramped padding | Seamless fit, refined dark inputs, glowing accents, clear palette |
| **PDF Question Paper** | Click did nothing or opened blank print dialog | Direct file download of `<CourseCode>_<Title>.pdf` |
| **AI Studio Left Panel** | Static generation, no Coursework Type or Timed toggle | Pre-generation controls for Test vs Assignment, Timed vs Untimed, Delivery Mode |
| **AI Studio Question Cards** | Read-only option chips with static AWS text | Fully editable question statements, editable options (A-D), clickable correct answer toggles |
| **AI Studio Sections** | Fixed sections with no attempt rules | Add/delete sections, title editing, Compulsory vs Optional attempt limit setting |
| **Student Dashboard** | Submitted tests did not show up under "Submitted" | Submitted tests immediately appear under "Submitted" with grade/status badge |
| **Teacher Review** | Review Submissions page showed empty list for interactive tests | Complete student attempt appears with auto-graded scores, answers, and seal |

---

## 5. Execution Roadmap & Verification Milestones

1. **Milestone 1:** Footer branding replacement & layout alignment in `AppShell.tsx` and `InteractiveAssessment.tsx`.
2. **Milestone 2:** Direct PDF download engine implementation in `PdfQuestionPaper.tsx`.
3. **Milestone 3:** Dynamic topic-aware AI generation engine in `aiGenerator.ts`.
4. **Milestone 4:** Pre-generation parameters, section attempt limits, and option editor in `AiAssignmentStudio.tsx`.
5. **Milestone 5:** Submissions database synchronization and review visibility in `server.ts`, `StudentDashboard.tsx`, and `TeacherReview.tsx`.
6. **Milestone 6:** Full test pass (105 tests) and production build validation.

