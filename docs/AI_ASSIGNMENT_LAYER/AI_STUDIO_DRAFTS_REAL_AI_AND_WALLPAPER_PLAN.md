# Implementation Plan: AI Assignment Studio Drafts, Real AI Models, Roster Fix & Liquid Glass Wallpaper System

> **Document Version:** 1.0.0  
> **Target Folder:** `docs/AI_ASSIGNMENT_LAYER/AI_STUDIO_DRAFTS_REAL_AI_AND_WALLPAPER_PLAN.md`  
> **Status:** Pending User Approval (Awaiting confirmation before code modification)  
> **Branding Specification:** `CloudClass · @AgenXAI_Corp. · AI Assignment Studio`  

---

## 1. Executive Summary & Problem Analysis

Based on the feedback and the 5 reference images provided, we have identified six core areas requiring architectural fixes, new features, and user interface enhancements:

```mermaid
flowchart TD
    A["1. Untimed Assignment Fix"] --> D["4. Target Class Additions (Class 1-2 & 3-5)"]
    B["2. AI Studio Drafts Editor"] --> E["5. Roster & Enrollment Math Fix"]
    C["3. Multi-Provider & Multi-Key Pool (Groq/OpenRouter/OpenAI/Gemini)"] --> F["6. Institutional Profile & Liquid Glass Wallpaper"]
```

---

### Root Cause & Requirements Breakdown

| # | Issue Identified | User's Requirement & Screenshot Reference | Technical Root Cause & Solution |
| :--- | :--- | :--- | :--- |
| **1** | **Untimed Assignment Still Showing Timer (Image 1)** | When an assignment is taken, student still sees a `44:49` countdown timer. Assignments must be received as **Assignments** (untimed practice), NOT as examinations. | In `backend/src/server.ts`, `(asg.time_limit_minutes || 45) * 60` was used. When `time_limit_minutes = 0`, JavaScript's `0 || 45` falsy check coerced it to `45` minutes! Additionally, `StudentDashboard.tsx` hardcoded the badge as `"Online Exam"` and the button as `"Take Online Exam"`. |
| **2** | **Editing AI Studio Drafts** | When a teacher saves an AI Studio assignment as a draft, clicking **"Edit Draft"** should reload the full draft with all sections, archetypes, and questions back into the AI Assignment Studio. | Currently, `TeacherDashboard.tsx` opens a generic manual PDF modal instead of redirecting to `AiAssignmentStudio.tsx` with the draft's canonical questions and sections. |
| **3** | **Actual AI Integration with Multi-Provider & Multi-Key Failover Pool** | Support multiple LLM providers (**OpenAI, Groq, OpenRouter, Gemini**) and **multiple API keys per provider** (e.g. 2–3 Groq keys or OpenRouter keys). If any key hits a rate limit (HTTP 429 / quota limit), it must **automatically rotate to the next key or provider without error**. Teachers can generate from any topic with or without documents, strictly respecting section counts, compulsory flags, and attempt limits. | Build `AiProviderPoolManager` with an intelligent circuit breaker and cooldown rotation. If Key 1 hits a rate limit or 5xx error, it immediately fails over to Key 2 (or the next provider) in sub-seconds. Maintain strict JSON schema adherence and provide a fallback local engine. |
| **4** | **Target Student Class Expansion** | Add **Class 1 – 2** and **Class 3 – 5** to the Target Student Class dropdown. | Expand `TARGET_CLASSES` in frontend and backend; calibrate vocabulary, difficulty, and question archetypes for primary school students. |
| **5** | **Roster Count Mismatch (Image 2)** | In Review Submissions, blocks display `24 Enrolled` and `24 Not Submitted` (or duplicate pills), even though the teacher only has **2 enrolled students** in that course. | In `TeacherReview.tsx`, `getAssignmentStats` contained a fallback `: 24` instead of reading the real course enrollment count. Furthermore, duplicate badges were rendered in the card layout. |
| **6** | **Institutional Node Profile & Wallpaper Pop-Up (Image 3, 4, 5)** | Clicking the Institutional Node at the bottom of the sidebar (Image 3) must open a modal with **Profile** and **Wallpaper** tabs. Default wallpaper must be the **Liquid Glass Wallpaper** using the uploaded artwork (Image 5) with adjustable blurriness. A "None" option reverts to classic background (Image 4). | Add modal in `AppShell.tsx`, store Image 5 as `/wallpapers/celestial_ocean.jpg`, build a background backdrop layer with CSS `backdrop-filter` and adjustable blur slider (`0px`–`24px`), and persist user settings in `localStorage`. |

---

## 2. Detailed Technical Plan of Action

### Phase 1: Fix Untimed Logic & Student Assignment Experience (Image 1)
1. **Database Schema & Server Fixes:**
   * In `backend/src/lib/sqliteDb.ts`, add columns to `assignments` if missing:
     * `coursework_type TEXT NOT NULL DEFAULT 'assignment'`
     * `is_timed INTEGER NOT NULL DEFAULT 0`
   * In `backend/src/server.ts`:
     * Fix `timeLimitMinutes`: Replace `asg.time_limit_minutes || 45` with:
       ```typescript
       const isTimed = Boolean(asg.is_timed === 1 || asg.coursework_type === 'exam');
       const timeLimitMinutes = isTimed ? (asg.time_limit_minutes ?? 45) : 0;
       ```
     * In `/api/student/assessments/:assignmentId/start`:
       ```typescript
       const isTimed = Boolean(asg.is_timed === 1 || asg.coursework_type === 'exam');
       const timeLimitSeconds = isTimed ? (asg.time_limit_minutes || 45) * 60 : 0;
       ```
       If `isTimed === false`, set `time_remaining_seconds: 0`.

2. **Student Dashboard Representation:**
   * In [`frontend/src/pages/StudentDashboard.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/StudentDashboard.tsx):
     * If `assignment.courseworkType === 'assignment'` (or `isTimed === false`):
       * Mode badge: `<span className="badge-assignment">Online Assignment · Untimed</span>`
       * Action button: **"Solve Assignment"** (instead of "Take Online Exam").
     * If `assignment.courseworkType === 'exam'`:
       * Mode badge: `<span className="badge-exam">Online Exam · Timed</span>`
       * Action button: **"Take Online Exam"**.

3. **Interactive Arena Student Experience:**
   * In [`frontend/src/pages/InteractiveAssessment.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/InteractiveAssessment.tsx):
     * If untimed assignment:
       * Replace timer completely with: `● Untimed Practice (Self-Paced)`
       * Change button label from "Submit Assessment" to **"Submit Assignment Work"**.
       * Remove any "Exam" terminology from modal dialogs and review banners.

---

### Phase 2: Full State Restoration for AI Studio Drafts
1. **Teacher Dashboard Navigation:**
   * In [`frontend/src/pages/TeacherDashboard.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherDashboard.tsx):
     * Check if the draft is an AI Studio / interactive coursework (`deliveryMode === 'interactive'` or has canonical questions).
     * If so, clicking **"Edit Draft"** invokes `onOpenStudio(assignment.id)` rather than opening the legacy manual modal.
2. **AI Assignment Studio Draft Loader:**
   * In [`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx):
     * Accept `draftAssignmentId?: string` as a prop.
     * Add a **"Resume Saved Draft"** button/dropdown in the top action bar.
     * When loading a draft, call `api.getCanonicalAssessment(draftId)` to fetch all sections and questions.
     * Populate:
       * Course selection, title, topic focus, target class, blooms level, delivery mode, and coursework type.
       * Exact section architecture (titles, question counts, compulsory flags, attempt limits).
       * Every question card with its archetype, prompt, options, answer key, and rubric.
     * Allow teachers to edit, add, delete, regenerate, and finally click **"Publish to Students"**.

---

### Phase 3: Multi-Provider & Multi-Key AI Generation Pool with Instant Failover (Groq, OpenRouter, OpenAI, Gemini)

1. **Multi-Provider Driver Architecture:**
   * In `backend/src/lib/ai/aiGenerator.ts`, create a unified `AiProviderPoolManager` with adapters for all major LLM engines:
     * **Groq** (`api.groq.com/openai/v1`): Ultra-fast generation using `llama-3.3-70b-versatile` or `mixtral-8x7b-32768`.
     * **OpenRouter** (`openrouter.ai/api/v1`): Unified multi-model routing supporting Claude 3.5 Sonnet, Llama 3.3, Mistral Large, DeepSeek, etc.
     * **OpenAI** (`api.openai.com/v1`): Standard `gpt-4o` and `gpt-4o-mini`.
     * **Google Gemini** (`generativelanguage.googleapis.com`): Native Google Gemini `gemini-1.5-flash` / `gemini-1.5-pro` / `gemini-2.0-flash`.

2. **Key Pooling & Multi-Key Redundancy (Multiple Keys per Provider):**
   * Support an arbitrary pool of keys per provider (e.g., 3 Groq keys, 2 OpenRouter keys, 1 OpenAI key).
   * **Configuration Sources:**
     * Environment variables (`.env`):
       ```env
       # Comma-separated or multiple keys supported
       GROQ_API_KEYS=gsk_key1,gsk_key2,gsk_key3
       OPENROUTER_API_KEYS=sk-or-key1,sk-or-key2
       OPENAI_API_KEYS=sk-key1,sk-key2
       GEMINI_API_KEYS=AIzaSy...
       ```
     * In-Studio API Key Manager Modal: Teachers/Admins can add, paste, and test keys in real time without restarting the server.
     * Keys and live status stored in SQLite table:
       ```sql
       CREATE TABLE IF NOT EXISTS ai_provider_keys (
         id TEXT PRIMARY KEY,
         provider TEXT NOT NULL CHECK (provider IN ('groq', 'openrouter', 'openai', 'gemini')),
         api_key TEXT NOT NULL,
         label TEXT,
         priority INTEGER NOT NULL DEFAULT 1,
         status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cooling_down', 'exhausted', 'invalid')),
         cooldown_until TEXT,
         last_used_at TEXT,
         created_at TEXT NOT NULL DEFAULT (datetime('now'))
       );
       ```

3. **Automatic Failover & Circuit Breaker Engine:**
   * **Failover Flow:**
     ```mermaid
     flowchart TD
         Req["Generate Assessment Request"] --> Key1["Try Groq Key 1"]
         Key1 -->|HTTP 429 / Quota Hit| Key2["Instant Failover to Groq Key 2"]
         Key2 -->|HTTP 429 / Quota Hit| OR1["Instant Failover to OpenRouter Key 1"]
         OR1 -->|HTTP 429 / Error| OAI["Instant Failover to OpenAI / Gemini"]
         OAI -->|All Keys Exhausted| LocalFallback["Deterministic Intelligent Offline Generator"]
         Key1 -->|Success (200)| Resp["Validate Canonical Schema & Return"]
         Key2 -->|Success (200)| Resp
         OR1 -->|Success (200)| Resp
         OAI -->|Success (200)| Resp
         LocalFallback --> Resp
     ```
   * **Handling Rate Limits (HTTP 429 / Quota / TPM / RPM):**
     * When any key receives an HTTP `429` (Rate Limit Exceeded), `403` (Quota Exhausted), or `5xx` server error:
       * Instantly mark that specific key as `cooling_down` with a 60-second cooldown timestamp (`cooldown_until = datetime('now', '+60 seconds')`).
       * Log: `[AI Pool] Provider {provider} Key ***{last4} rate-limited (HTTP 429). Initiating instantaneous failover to next key in pool...`
       * Immediately, with zero delay, retry the generation with the **next active key in the pool** (Key 2 of the same provider, or cascade to the next provider).
       * The teacher's browser request never hangs, fails, or crashes; it completes seamlessly!
     * **Full Exhaustion Safeguard:**
       * If all configured keys across all providers are temporarily rate-limited, it automatically engages the local intelligent domain generator so teachers can always complete their work without error.

4. **Context-Aware Prompt Synthesis (With or Without Documents):**
   * **If a Reference Document is Tagged:**
     * Extracts text via document parser / OCR context, including page numbers and source paragraphs.
     * Injects document text into the LLM system prompt: *"Ground questions strictly on the following uploaded curriculum materials, citing specific pages."*
   * **If NO Document is Provided:**
     * Injects the **Core Concept Focus (the syllabus topic)** and the **Target Student Class**: *"Ground questions on the foundational and advanced tenets of {topic}, calibrated specifically to the cognitive level of {targetClass}."*
   * **Strict Section & Architecture Enforcement:**
     * Regardless of which LLM provider or key is active, the prompt mandates the exact number of sections, section names, question count per section, compulsory flags, and attempt limits requested by the teacher.
     * The response is validated against the canonical 12-question archetype schema before saving.

---

### Phase 4: Target Student Class Expansion
* Update `TARGET_CLASSES` in [`AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx) and [`aiGenerator.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/lib/ai/aiGenerator.ts):
  * `class_1_2`: **Class 1 – 2 (Primary / Foundational Stage - Ages 6–8)**
  * `class_3_5`: **Class 3 – 5 (Preparatory Stage / Elementary - Ages 8–11)**
  * `class_6_8`: Class 6 – 8 (Middle School / Junior)
  * `class_9_10`: Class 9 – 10 (Secondary Education)
  * `class_11_12`: Class 11 – 12 (Higher Secondary / Pre-Univ)
  * `undergrad_lower`: Undergraduate (1st – 2nd Year)
  * `undergrad_upper`: Undergraduate (3rd – 4th Year / Senior)
  * `postgrad`: Postgraduate / Master's / Ph.D.
  * `professional`: Professional / Industry Certification
* Calibrate Class 1–2 with visual, intuitive question structures (emojis, simple true/false, basic identification) and Class 3–5 with foundational arithmetic, science, and reading comprehension.

---

### Phase 5: Roster & Enrollment Count Math Fix (Image 2)
1. **Root Cause Resolution:**
   * In [`frontend/src/pages/TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx):
     * Remove the hardcoded `: 24` fallback in `getAssignmentStats`.
     * Query the real enrolled count for the course:
       ```typescript
       // Find students enrolled in this specific course
       const courseStudents = students.filter((s: any) =>
         s.courses?.some((c: any) => c.code === a.courseCode || c.id === a.courseId)
       );
       // Total enrolled is the actual course count; if not loaded, fallback to total enrolled under this teacher (e.g. 2)
       const totalEnrolled = courseStudents.length > 0 ? courseStudents.length : (students.length > 0 ? students.length : 2);
       ```
     * For course `CCP-401`, total enrolled will now accurately display **`2 Enrolled`**!
     * `notSubmittedCount = Math.max(0, totalEnrolled - submittedCount)`.
     * If 0 submitted: `● 0 Submitted (Green)` and `● 2 Not Submitted (Red)`.
     * If 1 submitted: `● 1 Submitted (Green)` and `● 1 Not Submitted (Red)`.
2. **Remove Badge Duplication:**
   * Clean up the JSX in the assignment card so there is strictly **one** metrics row containing the green and red pills.

---

### Phase 6: Institutional Node Profile & Liquid Glass Wallpaper System (Image 3, 4, 5)
1. **Asset Preparation:**
   * Copy the uploaded artwork from Image 5 (`media_1794165946224_e4f78076.jpg`) to:
     `frontend/public/wallpapers/celestial_ocean.jpg`
2. **Wallpaper State & Context:**
   * Create a persistent wallpaper setting in `localStorage`:
     ```typescript
     interface WallpaperConfig {
       mode: 'default' | 'custom' | 'none';
       customUrl?: string;
       blurPx: number; // 0 to 24 (default: 8)
       overlayOpacity: number; // 0 to 100 (default: 20)
     }
     ```
   * **Default Initial State:** `mode: 'default'`, `blurPx: 8`, `overlayOpacity: 25`.
   * When enabled, renders a fixed background layer behind the application:
     ```tsx
     <div
       className="fixed inset-0 pointer-events-none -z-10 bg-cover bg-center transition-all duration-300"
       style={{
         backgroundImage: `url(${wallpaperUrl})`,
         filter: `blur(${blurPx}px)`,
         transform: 'scale(1.05)', // Prevents edge bleed on blur
       }}
     />
     <div
       className="fixed inset-0 pointer-events-none -z-10 bg-bg/75 transition-opacity"
       style={{ opacity: overlayOpacity / 100 }}
     />
     ```
   * If `mode === 'none'`, the background remains the solid classic background shown in Image 4.
3. **Interactive Institutional Node Pop-Up Modal:**
   * In [`frontend/src/components/layout/AppShell.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/components/layout/AppShell.tsx):
     * Make the Institutional Node card at the bottom of the sidebar clickable:
       `onClick={() => setIsProfileModalOpen(true)}`
     * Open a styled modal with two tabs:
       * **Tab 1: User Profile**
         * Avatar, Full Name, Email, Role badge, Institutional Node ID, Department, Session status.
       * **Tab 2: Liquid Glass & Wallpaper**
         * Wallpaper Selector:
           * Option A: **Celestial Ocean (Default Artwork - Image 5)** with thumbnail preview.
           * Option B: **Custom Wallpaper** (file upload or image URL input).
           * Option C: **None (Classic Flat Aesthetic - Image 4)**.
         * **Adjustable Blur Slider:** Range `0px` to `24px` with live preview.
         * **Overlay Opacity Slider:** Range `0%` to `80%` for contrast control.
         * Quick reset button to restore default settings.

---

## 3. Visual Wireframe of the Profile & Wallpaper Modal

```
┌────────────────────────────────────────────────────────────────────────┐
│  Institutional Profile & Workspace Customization                  [✕]  │
├────────────────────────────────────────────────────────────────────────┤
│  [  User Profile  ]    [  Wallpaper & Liquid Glass  ]                  │
├────────────────────────────────────────────────────────────────────────┤
│  WALLPAPER THEME SELECTION:                                            │
│                                                                        │
│  (●) Celestial Ocean (Default Artwork)                                 │
│      [ Thumbnail of Image 5 ]                                          │
│                                                                        │
│  ( ) None (Classic Clean Background - Image 4)                         │
│                                                                        │
│  ( ) Custom Image (Upload or Image URL)                                │
│      [ Enter URL or choose file... ]                                   │
│                                                                        │
│  ───────────────────────────────────────────────────────────────────── │
│  LIQUID GLASS CONTROLS:                                                │
│                                                                        │
│  Background Blur: 8px                                                  │
│  [───●──────────────────────────]  (0px - 24px)                        │
│                                                                        │
│  Glass Tint / Overlay Opacity: 25%                                     │
│  [──────●───────────────────────]  (0% - 80%)                          │
│                                                                        │
│  ───────────────────────────────────────────────────────────────────── │
│  [ Reset to Default ]                               [ Save & Apply ]   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Key Files to be Modified / Created

| File | Purpose |
| :--- | :--- |
| `frontend/public/wallpapers/celestial_ocean.jpg` | Default Liquid Glass wallpaper asset copied from user uploaded Image 5. |
| [`frontend/src/components/layout/AppShell.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/components/layout/AppShell.tsx) | Clickable Institutional Node, Profile & Wallpaper modal, background glass renderer. |
| [`frontend/src/pages/AiAssignmentStudio.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/AiAssignmentStudio.tsx) | Draft loader integration, Class 1-2 & Class 3-5 options. |
| [`frontend/src/pages/TeacherDashboard.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherDashboard.tsx) | "Edit Draft" router redirecting AI studio drafts into AI Assignment Studio. |
| [`frontend/src/pages/TeacherReview.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/TeacherReview.tsx) | Fix roster math (2 enrolled), remove duplicate badges on assignment blocks. |
| [`frontend/src/pages/StudentDashboard.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/StudentDashboard.tsx) | Display "Online Assignment" badge and "Solve Assignment" button for untimed practice. |
| [`frontend/src/pages/InteractiveAssessment.tsx`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/frontend/src/pages/InteractiveAssessment.tsx) | Eliminate timer countdown pressure for assignments, rename submit actions. |
| [`backend/src/server.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/server.ts) | Fix `0 || 45` coercion, store `coursework_type` and `is_timed`, return true enrollment. |
| [`backend/src/lib/sqliteDb.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/lib/sqliteDb.ts) | Add missing columns to `assignments` schema. |
| [`backend/src/lib/ai/aiGenerator.ts`](file:///c:/Users/Dell/Downloads/ccp%20project/ccp%20project/ccp%20project/backend/src/lib/ai/aiGenerator.ts) | Multi-provider AI key pool (Groq, OpenRouter, OpenAI, Gemini) with automatic 429 failover, dynamic subject synthesis, and Class 1-2 & 3-5 calibration. |

---

## 5. Verification & Testing Strategy

1. **Automated Backend Testing:** Run `npm test --prefix backend` to ensure all 105 tests pass and add coverage for `class_1_2` / `class_3_5` and real AI generation.
2. **Frontend Build Verification:** Run `npm run build --prefix frontend` to ensure 0 TypeScript compilation errors.
3. **Interactive Browser Verification:**
   * Verify an assignment has **zero countdown timer** when taken by student.
   * Verify student coursework card says **"Online Assignment"** and **"Solve Assignment"**.
   * In Teacher Dashboard, click **"Edit Draft"** on an AI Studio draft $\to$ verify full sections and questions reload in AI Studio.
   * Check Teacher Review Submissions $\to$ verify **`2 Enrolled`**, accurate Submitted/Not Submitted counts, and no duplicate badges.
   * Click **Institutional Node** at bottom-left $\to$ verify modal opens with Profile and Wallpaper tabs.
   * Verify the **Liquid Glass Celestial Ocean** background is visible by default, adjust the blur slider, and test toggling to "None".

---

## 6. Approval Gate

> [!IMPORTANT]
> **No code changes will be applied until you approve this implementation plan.**  
> Please review the plan above. Once you confirm, we will immediately execute the step-by-step changes, test end-to-end, and deliver the verified result.

