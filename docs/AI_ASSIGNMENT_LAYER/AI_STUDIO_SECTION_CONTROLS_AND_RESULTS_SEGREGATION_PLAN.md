# CloudClass AI Assignment Studio: Section Architecture Controls, Target Class Calibration, Dynamic Question Type Transformation, Marks Calculation & Student Results Segregation Plan

**Document Version:** 2.3.0  
**Target Architecture:** CloudClass Liquid Glass Academic Platform  
**Target Directory:** `docs/AI_ASSIGNMENT_LAYER/AI_STUDIO_SECTION_CONTROLS_AND_RESULTS_SEGREGATION_PLAN.md`  
**Author:** Google DeepMind Advanced Agentic Coding Team  
**Branding Reference:** `CloudClass · @AgenXAI_Corp. · AI Assignment Studio`  

---

## 1. Executive Summary & Complete Requirement Understanding

Based on comprehensive instructor workflows and the latest feedback, this document specifies the complete architectural diagnosis, data model design, user interface mechanics, and phase-by-phase implementation plan covering **five essential academic pillars**:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                             CORE REQUIREMENTS MATRIX                                                │
├──────────────────────────────────┬───────────────────────────────────────┬──────────────────────────────────────────┤
│ Requirement                      │ Current Limitation                    │ Target Academic Architecture             │
├──────────────────────────────────┼───────────────────────────────────────┼──────────────────────────────────────────┤
│ 1. Initial Section Controls in   │ Section controls only appeared        │ Pre-generation Section Architecture      │
│    Left Parameter Panel          │ post-generation in the right canvas;  │ Configurator embedded directly in Left   │
│    (Reference Image 1)           │ initial left panel had no section UI. │ Panel (Title, Q Count, Compulsory flag). │
├──────────────────────────────────┼───────────────────────────────────────┼──────────────────────────────────────────┤
│ 2. Target Student Class &        │ Generator lacked target student class;│ Interactive Target Class selector; age-  │
│    Dual-Core Grounding Engine    │ could drift outside syllabus or not   │ and class-appropriate phrasing; document │
│    (Class + Syllabus + Document) │ calibrate cognitive level to students.│ + "Core Concept Focus" (syllabus) as core│
├──────────────────────────────────┼───────────────────────────────────────┼──────────────────────────────────────────┤
│ 3. Post-Generation Question      │ Question type badge was static;       │ Interactive Question Type dropdown in    │
│    Paper Editing & Dynamic       │ teacher could not convert question    │ every card; seamless schema conversion   │
│    Question Type Transformation  │ archetypes (e.g. True/False -> Short  │ (options, answer key, rubric, starter    │
│                                  │ Answer, MCQ -> Code Editor).          │ code) with in-place specialized editors. │
├──────────────────────────────────┼───────────────────────────────────────┼──────────────────────────────────────────┤
│ 4. Accurate Total Marks &        │ Online exam grading failed to update  │ Isolated evaluation pipeline; exact sum  │
│    Evaluation Isolation          │ candidate submission row reliably;    │ of all question marks; independent sync  │
│    (Online Exam vs PDF)          │ PDF upload grades collided with it.   │ between Online Exam and PDF Upload tabs. │
├──────────────────────────────────┼───────────────────────────────────────┼──────────────────────────────────────────┤
│ 5. Per-Question Marks            │ Student Results only displayed        │ Dedicated Question Breakdown Drawer      │
│    Segregation in Student        │ aggregate score on GradeCard; zero    │ showing candidate answer, canonical key, │
│    Results                       │ breakdown of individual questions.    │ rubric, marks awarded, & teacher remarks.│
└──────────────────────────────────┴───────────────────────────────────────┴──────────────────────────────────────────┘
```

---

## 2. Technical Diagnosis & Architectural Understanding

### A. Initial Section Controls in Left Parameter Panel (Reference Image 1)
- **Observed Deficiency:**
  In Reference Image 1, the left panel (**GENERATION PARAMETERS**) provides controls for *Coursework Type*, *Target Course*, *Title*, *Core Concept Focus*, *Bloom's Level*, *Difficulty*, *Delivery Mode*, *Time Limit*, and *Grounding Materials*.
  However, the teacher had no controls in this initial panel to define:
  1. The **number of sections** to generate before invoking the AI synthesizer.
  2. The **number of questions** in each specific section.
  3. Whether each section is **Compulsory** (all questions mandatory) or **Optional** (choice allowed).
  4. The **maximum attempt limit** for optional sections (e.g., *"Attempt any 3 of 5 questions"*).
- **Target Solution:**
  Embed an interactive **Section Architecture Configuration** widget directly inside the left panel of [`AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx) before generation:
  - Add / remove sections via a clean `+ Add Section` trigger.
  - Set each section's title, question count stepper (1–20), and compulsory switch.
  - When set to optional, configure the attempt limit.
  - Pass `sectionsConfig` to `/api/ai/generate-assignment` so the AI generator synthesizes the exact section layout requested.

```
┌────────────────────────────────────────────────────────────────────────┐
│ LEFT PARAMETER PANEL: SECTION ARCHITECTURE CONTROLS                   │
├────────────────────────────────────────────────────────────────────────┤
│ [Coursework Type] [Target Class / Grade] [Target Course] [Title]       │
│ [Core Concept Focus (Syllabus)] [Bloom's Level] [Difficulty]           │
│ [Delivery Mode] [Time Limit]                                           │
│                                                                        │
│ ┌─ SECTION ARCHITECTURE (2 Sections Configured) ─────────── [+ Add] ─┐ │
│ │                                                                    │ │
│ │ ┌─ Section 1: Objective Core ───────────────────────── [Trash] ──┐ │ │
│ │ │ Title: [ Section A: Objective & Foundation Principles        ] │ │ │
│ │ │ Questions: [ 5 ]   Mode: [✓ Compulsory (All Required)]         │ │ │
│ │ └────────────────────────────────────────────────────────────────┘ │ │
│ │                                                                    │ │
│ │ ┌─ Section 2: Analytical Synthesis ─────────────────── [Trash] ──┐ │ │
│ │ │ Title: [ Section B: Analytical Design & Code Synthesis       ] │ │ │
│ │ │ Questions: [ 3 ]   Mode: [ Optional Skips ] Max Attempt: [ 2 ] │ │ │
│ │ └────────────────────────────────────────────────────────────────┘ │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│ [Grounding Materials Selection]                                        │
│ [Synthesize Grounded Assessment Button]                                │
└────────────────────────────────────────────────────────────────────────┘
```

---

### B. Target Student Class & Dual-Core Grounding Engine (Class + Syllabus + Document)
- **User Requirement:**
  *"also in the ai studio add a section of class like for which class student is the assignment being made so that it is class and age appropriate for the student as well as the document and the 'Core Concept Focus' (the syllabus) should be used to make the final assignment and should be the core for building the assignment"*
- **Observed Deficiency:**
  1. The studio lacked a **Target Class / Student Grade Level** parameter. The generator had no notion of whether the assessment was intended for a secondary school student (e.g. Class 9–10) or a university engineering senior, leading to potential vocabulary/cognitive mismatches.
  2. The relationship between the uploaded reference material and the **"Core Concept Focus"** needed strict academic anchoring: both must serve as the **uncompromising core** for generating the assessment, preventing generic out-of-syllabus questions.
- **Target Solution:**
  1. **Target Student Class Selector in Left Parameter Panel:**
     Add a dedicated **Target Class / Academic Tier** selector supporting standard academic cohorts:
     - `Class 6 – 8 (Middle School / Junior)`
     - `Class 9 – 10 (Secondary Education)`
     - `Class 11 – 12 (Higher Secondary / Pre-University)`
     - `Undergraduate Freshman / Sophomore (Year 1 & 2)`
     - `Undergraduate Junior / Senior (Year 3 & 4 / B.Tech / B.Sc)`
     - `Postgraduate / Master's / Ph.D. Level`
     - `Professional / Industry Certification`
  2. **Class & Age-Appropriate Calibration Engine:**
     - **Cognitive & Vocabulary Scaffolding:** For lower classes (Middle/Secondary), phrasing uses concrete analogies, guided step-by-step instructions, and accessible vocabulary. For university and postgraduate tiers, questions utilize formal domain nomenclature, system architectural trade-offs, edge-case evaluations, and code synthesis.
     - **Rubric & Partial Credit Strictness:** Adjusted to grade-level norms (e.g. conceptual explanation vs mathematical proof vs production-ready code).
  3. **Dual-Core Grounding Architecture (Syllabus + Document):**
     - **Syllabus Boundary ("Core Concept Focus"):** Establishes the exact curriculum scope and learning objectives. Every synthesized question must map to a topic declared in the Core Concept Focus.
     - **Document Authority:** Provides the factual grounding text, definitions, code examples, tables, and page citations.
     - **Syllabus-Anchored Tags:** Every generated question includes `syllabus_unit`, `concept_tag`, and `source_citation` verifying its dual grounding.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ DUAL-CORE GROUNDING & CLASS APPROPRIATENESS CALIBRATION MATRIX                                      │
├─────────────────────┬─────────────────────────────────┬────────────────────────────────────────────┤
│ Academic Class Tier │ Cognitive Phrasing & Vocabulary │ Grounding Application (Document + Syllabus)│
├─────────────────────┼─────────────────────────────────┼────────────────────────────────────────────┤
│ Class 6 – 8         │ Foundational, concrete,         │ Explains concepts using intuitive analogies│
│ (Middle School)     │ accessible terminology          │ directly from introductory doc chapters    │
├─────────────────────┼─────────────────────────────────┼────────────────────────────────────────────┤
│ Class 9 – 10        │ Applied definitions, logical    │ Tests core laws, properties, and direct    │
│ (Secondary)         │ cause-and-effect reasoning      │ calculations explicitly present in syllabus│
├─────────────────────┼─────────────────────────────────┼────────────────────────────────────────────┤
│ Class 11 – 12       │ Rigorous analytical framing,    │ Multi-step problems, structural formulas,  │
│ (Higher Secondary)  │ domain-specific keywords        │ and conceptual proofs grounded in syllabus │
├─────────────────────┼─────────────────────────────────┼────────────────────────────────────────────┤
│ Undergraduate       │ Engineering trade-offs, formal  │ Architectural synthesis, IAM JSON policies,│
│ (Year 1 to 4)       │ design, edge-case analysis      │ algorithmic complexity, code stubs in docs │
├─────────────────────┼─────────────────────────────────┼────────────────────────────────────────────┤
│ Postgraduate /      │ Research-level evaluation,      │ Formal optimization, fault-tolerant design,│
│ Professional        │ high-depth architectural debate │ enterprise governance models from materials│
└─────────────────────┴─────────────────────────────────┴────────────────────────────────────────────┘
```

---

### C. Post-Generation Question Paper Editing & Dynamic Question Type Transformation
- **Observed Deficiency:**
  Once the AI synthesized the assignment, the teacher could edit the question text and MCQ options, but the **question type was locked as a static badge** (e.g., `<span ...>{q.questionType.replace('_', ' ')}</span>`).
  The teacher had no ability to change the question archetype:
  - If the AI created a `true_false` question, the teacher could not convert it into a `short_answer` or `mcq_single`.
  - If a question was `mcq_single`, the teacher could not transform it into `fill_blank`, `assertion_reason`, or `code_editor`.
  - Non-MCQ questions (like True/False, Short Answer, Fill in the Blank, Code Editor) lacked in-place specialized editors for answer keys, rubrics, and starter code.
- **Target Solution:**
  1. **Interactive Type Switcher Dropdown:** Replace the static badge in the question card header with an interactive type selector supporting all 10 supported academic archetypes:
     - `mcq_single`: Multiple Choice (Single Choice)
     - `mcq_multiple`: Multiple Choice (Multiple Answers Allowed)
     - `true_false`: True / False Assertion
     - `fill_blank`: Fill in the Blank
     - `short_answer`: Short Answer (Subjective)
     - `long_answer`: Long Answer / Descriptive Essay
     - `code_editor`: Programming & Code Implementation
     - `numerical`: Numerical Value with Tolerance
     - `assertion_reason`: Assertion & Reason Analysis
     - `match_following`: Match the Following Pairs
  2. **Intelligent Schema Transformation Engine:**
     When the teacher changes the type from `OldType` to `NewType`:
     - **To `short_answer` / `long_answer`:** Strips MCQ options; initializes `rubric: { criteria: "Evaluate conceptual clarity, technical depth, and accurate terminology." }`.
     - **To `mcq_single`:** Generates default 4 options (A, B, C, D) if none exist; sets `answerKey: { correctOptionId: 'opt-a' }`.
     - **To `mcq_multiple`:** Converts single-choice key to `correctOptionIds: ['opt-a']`; allows multi-checkbox selection of correct options.
     - **To `true_false`:** Sets options to `[{id: 'opt-t', text: 'True'}, {id: 'opt-f', text: 'False'}]` with radio toggle for the correct answer.
     - **To `fill_blank`:** Clears options; sets `answerKey: { acceptedAnswers: [''] }` with an input for accepted keywords.
     - **To `code_editor`:** Initializes `codeConfig: { language: 'python', starter_code: '# Complete the implementation below\n' }` with language picker.
     - **To `numerical`:** Initializes `answerKey: { correctValue: 0, marginOfError: 0 }`.
  3. **Tailored In-Place Editors:** Each archetype renders its tailored authoring controls (options editor, boolean toggle, keyword chip input, code editor textarea, or rubric guidelines).

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ QUESTION CARD: IN-STUDIO QUESTION TYPE TRANSFORMATION                                          │
├────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [Q1]  [Type Dropdown: True / False ▼]  [Difficulty: Easy ▼]   [Marks: 4]   [Regenerate] [Trash]│
│                                                                                                │
│ Question Statement:                                                                            │
│ [ Under the AWS Shared Responsibility Model, customer is responsible for guest OS patching.  ] │
│                                                                                                │
│ ┌─ Archetype Editor (Dynamic based on selected Type) ────────────────────────────────────────┐ │
│ │ • If True/False:    (●) True   (○) False   (Click to set canonical correct answer)         │ │
│ │ • If MCQ Single:    [A: Option 1 (✓)] [B: Option 2] [C: Option 3] [D: Option 4] [+ Option] │ │
│ │ • If Short Answer:  Rubric Guidelines: [Provide key evaluation criteria for manual grading]│ │
│ │ • If Fill in Blank: Accepted Canonical Answer(s): [ 'Operating System', 'OS' ]             │ │
│ │ • If Code Editor:   Language: [ Python ▼ ] Starter Code: [ def solve(input): ... ]         │ │
│ └────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ [Citation: pratham-goyal-portrait.png (p. 2)]                                                  │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### D. Marks Calculation & Dual-Mode Pipeline Isolation
- **Observed Deficiency:**
  1. **Total Marks Summation Mismatch:** When the teacher evaluated an online exam in `TeacherReview.tsx` and entered marks for each question, the total marks received by the student did not match the sum of individual question marks.
  2. **PDF Upload vs Online Exam Collision:** Marks entered in the "PDF Uploads" tab appeared in the student's results, but marks submitted from the "Online Exams" tab did not show up in the student's results.
- **Root Cause Analysis:**
  1. In `server.ts` line 1993 (`POST /api/teacher/attempts/:attemptId/grade`):
     ```ts
     const subId = 'sub-' + attemptId.replace('att-', '');
     sqliteDb.run(`UPDATE submissions SET status = ?, updated_at = ... WHERE id = ?;`, [..., subId]);
     ```
     If the submission row in `submissions` had a different ID (e.g. `sub-001` or a UUID generated during sync), `WHERE id = subId` updated **0 rows**.
     The row was never transitioned to `status = 'graded'`, and the foreign key in `evaluations` linked to a non-existent `submission_id`.
     As a result, `GET /api/submissions` returned `evaluation: null` for the online exam!
  2. In SQL score summation:
     ```sql
     SELECT SUM(COALESCE(manual_marks, auto_graded_marks, 0)) as total FROM assessment_answers WHERE attempt_id = ?;
     ```
     If a student skipped questions, no row existed in `assessment_answers`, causing those questions to be omitted from manual grading updates.
  3. In `TeacherReview.tsx`: After `handleSaveInteractiveGrade(true)` was executed, it never notified the global state or triggered `loadSharedData()`, so the client-side `submissions` array in React was never refreshed.
- **Target Solution:**
  1. Map the attempt directly to `submissions` by matching `(assignment_id, student_id)`.
  2. Ensure all questions in `assignment_questions` have rows in `assessment_answers` (upsert on review load/save so skipped questions can receive marks).
  3. Calculate `finalScore` strictly as the sum of all individual question scores (`COALESCE(manual_marks, auto_graded_marks, 0)`).
  4. Isolate PDF file submissions from Online Exam submissions by recording `delivery_mode` on the evaluation and submission records so grades never collide.
  5. Add an `onRefreshData?: () => void` callback to `TeacherReview.tsx` to refresh global React state upon publishing online exam grades.

---

### E. Question-by-Question Marks Segregation in Student Results
- **Observed Deficiency:**
  In `StudentResults.tsx`, students only saw a high-level summary card (`GradeCard`) with `sub.evaluation.marks` and general feedback. There was **no segregation of marks** showing how many marks the student scored on each question, what the student answered, what the correct answer was, or the teacher's individual remarks on specific questions.
- **Target Solution:**
  1. Create a dedicated student assessment result endpoint:
     `GET /api/student/assessments/:assignmentId/result`
     Returns the full evaluation hierarchy:
     - Total score vs Total maximum marks (e.g. `42 / 50 Marks`)
     - Cryptographic verification seal
     - Section-wise breakdown (Section A, Section B...)
     - Question-by-question segregation:
       - Question number, type, maximum marks
       - Candidate's submitted response
       - Canonical answer key / rubric
       - Marks awarded for that question
       - Teacher's specific remarks on that question
  2. Update `StudentResults.tsx` to provide a dedicated **Interactive Assessment Review Drawer / Modal** where students can inspect the exact segregation of marks for each question in their online exam.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ STUDENT RESULTS: QUESTION-BY-QUESTION MARKS SEGREGATION                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Overall Score: 42 / 50 Marks (84%) · Graded by: Prof. Pratham Goyal · Status: Graded   │
│ Cryptographic Seal: cc-sec-8839-a9f1-2026-sha256-verified                             │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ ▼ SECTION A: OBJECTIVE & FOUNDATION PRINCIPLES [18 / 20 Marks]                         │
│   ├─ Q1. MCQ Single: Under the AWS Shared Responsibility Model...                      │
│   │   • Candidate Answer: (A) Operating system patching and security group...          │
│   │   • Canonical Key:    (A)                                                          │
│   │   • Marks Awarded:    4 / 4 Marks (Auto-graded)                                    │
│   │                                                                                    │
│   ├─ Q2. Fill in the Blank: In an AWS IAM policy statement...                         │
│   │   • Candidate Answer: Condition                                                    │
│   │   • Canonical Key:    Condition                                                    │
│   │   • Marks Awarded:    4 / 4 Marks (Auto-graded)                                    │
│   │                                                                                    │
│   └─ Q3. MCQ Multiple: Distinguish Security Groups from Network ACLs...                │
│       • Candidate Answer: (A), (B)                                                     │
│       • Canonical Key:    (A), (B), (D)                                                │
│       • Marks Awarded:    3 / 5 Marks (Partial Credit)                                 │
│       • Teacher Remark:   Missed option (D) regarding numerical rule evaluation order. │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ ▼ SECTION B: ANALYTICAL DESIGN & CODE SYNTHESIS [24 / 30 Marks]                        │
│   ├─ Q1. Short Answer: Explain Auto Scaling and ALB Integration...                     │
│   │   • Candidate Answer: [Candidate's 5-sentence technical response]                 │
│   │   • Marks Awarded:    8 / 10 Marks                                                 │
│   │   • Teacher Remark:   Strong analysis of target groups; expand on scaling policies.│
│   │                                                                                    │
│   └─ Q2. Code Editor: AWS IAM JSON Policy Statement...                                 │
│       • Candidate Answer: [Formatted JSON Policy Code]                                 │
│       • Marks Awarded:    16 / 20 Marks                                                │
│       • Teacher Remark:   Syntax valid; condition block correctly restricts CIDR.     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. End-to-End Architectural Flow Diagram

```mermaid
flowchart TD
    subgraph S1["1. Left Panel Initial Controls (AiAssignmentStudio.tsx)"]
        UI_Sec["Section Configurator<br/>• Section Count<br/>• Titles & Q Counts<br/>• Compulsory Toggle<br/>• Attempt Limit"]
        UI_Class["Target Class Selector<br/>(Middle / Secondary / Higher Sec / Undergrad / Postgrad)"]
        UI_Syllabus["Core Concept Focus (Syllabus)<br/>+ Grounding Document Selection"]
        UI_Sec --> API_Gen["/api/ai/generate-assignment"]
        UI_Class --> API_Gen
        UI_Syllabus --> API_Gen
    end

    subgraph S2["2. Dual-Core Grounded AI Generator (aiGenerator.ts)"]
        API_Gen --> GenEngine["Dual-Core Generator<br/>• Anchored on Document + Syllabus<br/>• Calibrated for Target Class & Age<br/>• Synthesizes Configured Sections<br/>• Enforces Compulsory / Attempt Limits"]
    end

    subgraph S3["3. Post-Gen Question Type Transformation (AiAssignmentStudio.tsx)"]
        GenEngine --> Q_Cards["Interactive Question Cards"]
        Q_Cards --> Type_Select["Question Type Dropdown<br/>(MCQ, True/False, Short Answer, Code...)"]
        Type_Select --> Schema_Transform["transformQuestionArchetype()<br/>• Adapts Options & Answer Keys<br/>• Adapts Rubric & Starter Code"]
        Schema_Transform --> Edit_UI["Specialized In-Place Editors<br/>(Options, Booleans, Inputs, Code)"]
    end

    subgraph S4["4. Marks Calculation & Dual-Mode Sync (server.ts & TeacherReview.tsx)"]
        Edit_UI --> Pub_Exam["Publish to Students"]
        Pub_Exam --> Student_Attempt["Student Submits Attempt"]
        Student_Attempt --> TR_Grade["Teacher Grades Questions in Online Exam"]
        TR_Grade --> API_Grade["/api/teacher/attempts/:id/grade"]
        API_Grade --> SQL_Calc["Sum all question marks:<br/>SUM(COALESCE(manual_marks, auto_marks, 0))"]
        SQL_Calc --> SQL_Sync["Match candidate's canonical submission<br/>WHERE assignment_id=? AND student_id=?"]
        SQL_Sync --> Sub_Update["Update submissions status='graded'<br/>Upsert evaluations with exact total marks"]
        Sub_Update --> Refresh_Hook["Trigger loadSharedData() in App.tsx"]
    end

    subgraph S5["5. Student Results Segregation (StudentResults.tsx)"]
        Refresh_Hook --> Stud_View["Student Results View"]
        Stud_View --> API_Detail["/api/student/assessments/:id/result"]
        API_Detail --> Detail_Card["Per-Question Segregation Drawer<br/>• Section Groupings & Sub-totals<br/>• Question Statements<br/>• Student Answer vs Key<br/>• Marks Earned per Question<br/>• Teacher Remarks"]
    end
```

---

## 4. Phase-by-Phase Implementation Plan

### Phase 1: Left-Panel Initial Controls: Target Class & Section Architecture
- **Target File:** [`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx)
- **Modifications:**
  1. Add `targetClass` state and selector in the left parameters panel:
     ```ts
     const TARGET_CLASSES = [
       { id: 'class_6_8', label: 'Class 6 – 8 (Middle School / Junior)' },
       { id: 'class_9_10', label: 'Class 9 – 10 (Secondary Education)' },
       { id: 'class_11_12', label: 'Class 11 – 12 (Higher Secondary / Pre-Univ)' },
       { id: 'undergrad_lower', label: 'Undergraduate (1st – 2nd Year)' },
       { id: 'undergrad_upper', label: 'Undergraduate (3rd – 4th Year / Senior)' },
       { id: 'postgrad', label: 'Postgraduate / Master\'s / Ph.D.' },
       { id: 'professional', label: 'Professional / Industry Certification' },
     ];
     ```
  2. Embed the **Section Architecture Configurator** in the left panel:
     - Section cards with Section Title, Question count stepper (1 to 20), Compulsory switch, and Attempt Limit (when optional).
     - `+ Add Section` button and delete icons.
  3. Ensure `topicFocus` (the syllabus) is prominently labeled as **Core Concept Focus (Syllabus)**.
  4. Update `handleGenerateAssessment` payload:
     ```ts
     {
       courseId: selectedCourseCode,
       targetClass,
       title: assignmentTitle,
       topic: topicFocus,
       referenceMaterialIds: selectedDocIds,
       sectionsConfig: initialSectionsConfig,
       deliveryMode,
       bloomsTaxonomy: bloomsLevel,
       difficulty,
       timeLimitMinutes: isTimed ? timeLimitMinutes : 0,
       courseworkType
     }
     ```

---

### Phase 2: Dual-Core Grounded AI Generator (Class + Syllabus + Document)
- **Target File:** [`backend/src/lib/ai/aiGenerator.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/lib/ai/aiGenerator.ts)
- **Modifications:**
  1. Update `GenerateAssignmentParams` interface to accept:
     - `targetClass?: string;`
     - `sectionsConfig?: InitialSectionParam[];`
  2. Implement Class & Age Calibration:
     - Adapt question vocabulary, cognitive depth, and question complexity according to `targetClass`.
     - For secondary cohorts: focus on core principles, definitions, and direct application.
     - For university/senior cohorts: focus on architectural analysis, code implementation, edge-case evaluations, and trade-offs.
  3. Implement Dual-Core Syllabus & Document Grounding:
     - Extract syllabus objectives from `params.topic` and factual excerpts from uploaded reference documents.
     - Synthesize questions strictly within the intersection of the syllabus and reference document content.
     - Every question tags its `syllabus_concept` and attaches a verifiable `source_citation` (document name, page number, context).
  4. Generate the exact sections and question counts requested in `sectionsConfig`, honoring `is_compulsory` and `attempt_limit`.

---

### Phase 3: Post-Generation In-Place Question Editing & Dynamic Question Type Transformation
- **Target File:** [`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx)
- **Modifications:**
  1. Define supported archetype catalog:
     ```ts
     const QUESTION_TYPES = [
       { id: 'mcq_single', label: 'MCQ (Single Choice)', category: 'objective' },
       { id: 'mcq_multiple', label: 'MCQ (Multiple Answers)', category: 'objective' },
       { id: 'true_false', label: 'True / False', category: 'objective' },
       { id: 'fill_blank', label: 'Fill in the Blank', category: 'objective' },
       { id: 'short_answer', label: 'Short Answer', category: 'subjective' },
       { id: 'long_answer', label: 'Long Answer / Essay', category: 'subjective' },
       { id: 'code_editor', label: 'Code Implementation', category: 'practical' },
       { id: 'numerical', label: 'Numerical Value', category: 'objective' },
       { id: 'assertion_reason', label: 'Assertion & Reasoning', category: 'objective' },
       { id: 'match_following', label: 'Match the Following', category: 'objective' },
     ];
     ```
  2. Implement state transformation function `handleQuestionTypeChange(sectionId, questionId, newType)`:
     - When changing to `short_answer` or `long_answer`: Remove options, initialize default rubric criteria.
     - When changing to `mcq_single`: Ensure 4 options (A-D) exist and set `correctOptionId`.
     - When changing to `mcq_multiple`: Convert `correctOptionId` to `correctOptionIds: [correctOptionId]`.
     - When changing to `true_false`: Initialize options `[{id: 'opt-t', text: 'True'}, {id: 'opt-f', text: 'False'}]` and set `correctOptionId = 'opt-t'`.
     - When changing to `fill_blank`: Set `answerKey: { acceptedAnswers: [''] }`.
     - When changing to `code_editor`: Initialize `codeConfig: { language: 'python', starter_code: '# Complete the implementation below\n' }`.
     - When changing to `numerical`: Set `answerKey: { correctValue: 0, marginOfError: 0 }`.
  3. Render the interactive **Question Type Dropdown Selector** in the question header next to Q number.
  4. Build specialized in-place editors for each archetype:
     - **True / False Editor:** Two clickable pills (True / False) allowing immediate toggle of the correct answer.
     - **MCQ Editor:** Options inputs with add/delete buttons and correct-answer radio/checkbox toggles.
     - **Fill in Blank Editor:** Input for accepted keyword(s) with multiple synonym chip support.
     - **Subjective (Short/Long) Editor:** Editable grading rubric text area specifying evaluation criteria.
     - **Code Editor:** Language selector dropdown (`python`, `javascript`, `typescript`, `sql`, `java`, `cpp`) and syntax-highlighted starter code textarea.
     - **Numerical Editor:** Target numerical value input and margin of error / tolerance input.

---

### Phase 4: Accurate Total Marks Computation & Dual-Mode Pipeline Sync
- **Target Files:**
  - [`backend/src/server.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/server.ts)
  - [`frontend/src/pages/TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx)
- **Modifications in `server.ts`:**
  1. In `POST /api/teacher/attempts/:attemptId/grade`:
     - Upsert skipped question rows in `assessment_answers` so manual marks can be recorded.
     - Calculate `finalScore` strictly by summing all question marks:
       ```sql
       SELECT SUM(COALESCE(manual_marks, auto_graded_marks, 0)) as total
       FROM assessment_answers WHERE attempt_id = ?;
       ```
     - Locate candidate's canonical submission row using `(assignment_id, student_id)`:
       ```sql
       SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ?;
       ```
     - Update that submission to `status = isPublished ? 'graded' : 'submitted'`.
     - Upsert into `evaluations` linking to `submissions.id` with `marks = finalScore`, `feedback = body.generalFeedback`, and `published_at = isPublished ? datetime('now') : null`.
     - Tag evaluation with `delivery_mode = 'interactive'` to keep it completely isolated from PDF upload evaluations.
- **Modifications in `TeacherReview.tsx`:**
  1. Header Live Total Display: Dynamically display the sum of all question marks in real-time as the teacher inputs them:
     ```ts
     const currentTotalEvaluated = Object.values(attemptScores).reduce((sum, s) => sum + (Number(s.marks) || 0), 0);
     ```
     Render: `Total Score: ${currentTotalEvaluated} / ${totalMaxMarks} Marks`.
  2. Add an `onRefreshData?: () => void` prop. When `handleSaveInteractiveGrade(true)` succeeds, invoke `onRefreshData()` to immediately update `App.tsx` and the candidate's student results.

---

### Phase 5: Student Online Exam Results & Per-Question Marks Segregation
- **Target Files:**
  - [`backend/src/server.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/server.ts)
  - [`frontend/src/lib/api.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/lib/api.ts)
  - [`frontend/src/pages/StudentResults.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/StudentResults.tsx)
- **Modifications in `server.ts`:**
  1. Add endpoint `GET /api/student/assessments/:assignmentId/result`:
     - Verifies student token and fetches candidate's attempt for `assignmentId`.
     - Returns:
       - `attempt`: id, status, total_marks, max_marks, attempt_seal, submitted_at, evaluated_at
       - `sections`: section list with order and titles
       - `questions`: question list grouped by section, containing question text, question type, allocated marks, student answer, correct answer key, rubric, auto-graded marks, manual marks, final awarded marks, and teacher remarks.
- **Modifications in `StudentResults.tsx`:**
  1. Detect if the evaluated coursework is an **Online Interactive Exam** (`deliveryMode === 'interactive'`).
  2. For online exams, render an interactive **"View Question Breakdown"** drawer or expandable card.
  3. Inside the breakdown:
     - Section-by-section grouping with section sub-totals.
     - Each question card displays:
       - Question number, type badge, marks allocated.
       - Candidate's submitted response.
       - Official canonical key and marking rubric.
       - Awarded marks badge (e.g., `4 / 4 M` in green, `3 / 5 M` in blue, `0 / 4 M` in red).
       - Teacher's question-specific remark.
     - Bottom summary bar confirming the exact addition of all question marks equals the total score.

---

### Phase 6: PDF Compilation & Interactive Arena Consistency
- Ensure that questions whose types were changed post-generation compile cleanly in:
  1. [`PdfQuestionPaper.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/components/domain/PdfQuestionPaper.tsx): Handles rendering of the newly chosen type (e.g., converted short answers render answer lines, converted MCQs render options A-D, converted True/False renders options) and displays `Target Grade / Class` in the examination header block.
  2. [`InteractiveAssessment.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/InteractiveAssessment.tsx): Renders the proper student input interface for the updated question type.

---

### Phase 7: Verification & Automated Test Pass
1. Run all 105 backend tests via `npm test --prefix backend`.
2. Build frontend via `npm run build --prefix frontend`.
3. Build backend via `npm run build --prefix backend`.
4. Verify database state integrity in `backend/data/cloudclass.db`.

---

## 5. Expected User-Facing Changes

| Screen / Feature | Before Implementation | After Implementation |
|---|---|---|
| **AI Studio Left Panel** (Image 1) | No section controls before generation; no target class selector. | Pre-generation Section Architecture controls (Title, Q Count, Compulsory toggle, Attempt limit) AND **Target Student Class** selector in Left Panel. |
| **Grounded AI Generation** | Static sections; no age/class calibration; risk of syllabus drift. | Calibrated for target age/class; firmly anchored on uploaded **Reference Document** + **"Core Concept Focus" (the syllabus)** as the core building blocks. |
| **Question Type Editing in AI Studio** | Question type was a static badge; teacher could not change question types (e.g. True/False to Short Answer). | Interactive Question Type dropdown in every question card; dynamic schema transformation (options, answer key, rubric, starter code) and in-place specialized editors. |
| **Teacher Review Header** | No live total calculation; teacher had to manually add up question scores mentally. | Real-time score counter displaying `Total Evaluated: X / Max Y Marks`, updating dynamically as marks are typed. |
| **Online Exam Evaluation** | Publishing online exam grades failed to update candidate's submission row, causing grades to be lost or overwritten by PDF uploads. | Online exam marks are accurately computed from the sum of all question scores, reliably updated in the DB, and isolated from PDF uploads. |
| **Student Results Page** | Only displayed high-level aggregate score on `GradeCard`; no visibility into individual question performance. | Complete question-by-question marks segregation drawer showing student answer, answer key, rubric, awarded marks per question, and teacher remarks. |

---

## 6. Execution Roadmap & Approval Gate

This comprehensive plan covers all user requirements:
1. **Initial Section Architecture Controls** in the AI Studio Left Parameter Panel before generation.
2. **Target Student Class & Age-Appropriate Grounding** firmly anchored on the reference document and the "Core Concept Focus" (syllabus).
3. **Post-Generation Question Paper Editing & Dynamic Question Type Transformation** with in-place editors for all archetypes.
4. **Accurate Total Marks Calculation & Pipeline Isolation** between Online Exams and PDF Uploads.
5. **Per-Question Marks Segregation in Student Results** with candidate answers, canonical keys, rubrics, and marks breakdown.

Upon your approval, we will proceed immediately with the phased implementation.
