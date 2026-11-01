# Institutional Guidelines & Mandatory Policy Broadcast System (implementation2.md)

> **Specification & Architectural Plan:** Admin Institutional Policy Broadcasts with Expiration, Image Previews, and User Acknowledgement  
> **Status:** Proposal / Pending User Review  
> **Target Folder:** `c:\Users\Dell\Downloads\ccp project\ccp project\ccp project\leftovers`  
> **Prepared By:** Antigravity AI  
> **Date:** October 2026  

---

## 1. Feature Overview & Requirements Summary

When an Administrator uploads a document under the category **"Institutional Policy / Guideline"**, it should act not merely as a passive stored file, but as an **active institutional broadcast / announcement** pushed to all Students and Teachers upon logging in or refreshing the portal.

### Key Requirements Specified:
1. **Admin Policy Authoring Form (`AdminPanel.tsx`):**
   - **Document Description:** A multiline description field providing context, instructions, or an official notice body.
   - **Target Audience Selector (Checkboxes for Student & Teacher):**
     - Checkbox: `[x] Students`
     - Checkbox: `[x] Teachers`
     - **Targeting Rule:**
       - If only **"Students"** is selected $\rightarrow$ Visible strictly to students; teachers will never see the pop-up.
       - If only **"Teachers"** is selected $\rightarrow$ Visible strictly to teachers; students will never see the pop-up.
       - If **both** are selected $\rightarrow$ Visible to both Students and Teachers.
   - **Display Duration / Time Period:**
     - **Specific Date (`until_date`):** Date & time picker defining until when the policy remains active and visible.
     - **"Always" (`always`):** Indefinite visibility (policy persists continuously until acknowledged by each user).
   - **Image & Document Attachment:** If an image (PNG, JPG, WebP) is attached, it must be displayed visually within the student/teacher pop-up.
2. **Student & Teacher Policy Announcement Pop-up:**
   - **Prominent Title:** Formatted in **bold typography**.
   - **Attached Image Display:** Directly renders the uploaded image preview within the modal.
   - **Description Text:** Clear, readable policy content.
   - **Mandatory Acknowledgement Checkbox:**
     - Label: *"I have read it, will follow it, and don't show me this again"*
   - **"Close" Button & Re-appearance Rules:**
     - **If "Close" is clicked WITHOUT checking the checkbox:**  
       The pop-up dismisses for the current view, but **re-appears the next time the user opens the account or reloads the browser**.
     - **If checkbox is CHECKED AND "Close" is clicked:**  
       The policy is permanently marked as acknowledged for that user (`userId`), and **will never appear again** for them.
     - **Time Period Expiration:**  
       Once the specified date/time passes (`now > expiresAt`), the pop-up **stops appearing for everyone**, even if they hadn't checked the box.

---

## 2. Technical Architecture & Data Model

### A. Data Schema Updates (`MockDocumentRecord` in `mockData.ts` & `types.ts`)

```typescript
export interface MockDocumentRecord {
  id: string;
  title: string;
  filename: string;
  fileSizeBytes: number;
  fileType: string;
  category: 'submission' | 'assignment_brief' | 'institutional';
  uploadedBy: string;
  uploadedAt: string;
  s3Key: string;
  courseCode?: string;
  assignmentId?: string;

  // New Institutional Policy Broadcast Fields:
  description?: string;
  targetRoles?: ('student' | 'teacher')[]; // Targeted audience (student, teacher, or both)
  displayDuration?: 'always' | 'until_date';
  expiresAt?: string | null;     // ISO timestamp when display window closes
  imageUrl?: string | null;       // Base64 data URL or IndexedDB Blob URL for instant image display
}
```

### B. User Policy Acknowledgement Ledger (`persistentStore.ts`)

To track acknowledgements accurately across browser reloads:
- **Storage Key:** `ccp_policy_acknowledgements_v1`
- **Data Structure:**  
  `Record<string, string[]>`  
  Mapping each `userId` $\rightarrow$ array of acknowledged `documentId`s.
  ```json
  {
    "c0000000-0000-0000-0000-000000000001": ["doc-1730000001", "doc-1730000045"],
    "b0000000-0000-0000-0000-000000000001": ["doc-1730000001"]
  }
  ```
- **Helper Methods:**
  - `hasUserAcknowledged(userId: string, docId: string): boolean`
  - `acknowledgePolicy(userId: string, docId: string): void`

---

## 3. UI/UX Flow & Component Architecture

```mermaid
flowchart TD
    Admin["Administrator"] -->|Uploads Policy + Target Audience + Expiration + Image| AdminModal["Upload Modal (AdminPanel)"]
    AdminModal -->|Saves Record + Image Blob| Store["IndexedDB + LocalStorage Store"]

    User["Student or Teacher"] -->|Logs In / Reloads Page| AppShell["AppShell / App.tsx"]
    AppShell -->|Check Active Policies| Filter["Filter Engine"]
    
    Filter -->|1. Category == institutional| Check1{"Is Category Institutional?"}
    Check1 -- Yes --> CheckAudience{"Is User Role in Target Audience?"}
    CheckAudience -- No --> NoShow["Do NOT Show"]
    CheckAudience -- Yes --> Check2{"Has Expired? (now > expiresAt)"}
    Check2 -- No --> Check3{"User Acknowledged in Store?"}
    
    Check3 -- "No (Unacknowledged)" --> ShowPopup["Display Institutional Policy Pop-up"]
    Check3 -- "Yes (Already Acknowledged)" --> NoShow
    Check2 -- "Yes (Expired)" --> NoShow

    ShowPopup --> UserAction{"User Interaction"}
    UserAction -->|Clicks Close WITHOUT Checkbox| TempClose["Dismiss for current session only; Re-appears on next reload/login"]
    UserAction -->|Checks Box AND Clicks Close| PermDismiss["Record Acknowledgement in Store; NEVER appears again"]
```

---

## 4. Component Implementation Details

### Phase 1: Admin Upload Modal Enhancement (`AdminPanel.tsx`)
When the Admin selects **"Institutional Policy / Guideline"** in the category dropdown:
1. **Target Audience Checkboxes:**
   - `[x] Students` & `[x] Teachers` (default: both checked).
   - Saved as `targetRoles: ('student' | 'teacher')[]`.
2. **Description Field:**
   - Textarea: `"Enter comprehensive guidelines, instructions, or institutional policy details..."`
3. **Display Time Window:**
   - **Option 1: "Always Show (Permanent Notice)"**  
     Sets `displayDuration = 'always'` and `expiresAt = null`.
   - **Option 2: "Show Until Date & Time"**  
     Renders a `<input type="datetime-local" />` allowing the admin to set the cutoff date.
4. **Image Attachment Handling:**
   - If an image file (`image/png`, `image/jpeg`, `image/webp`) is chosen:
     - Captured as a real binary blob in `IndexedDB`.
     - Data URL or Blob URL generated for instant inline display.
5. **Audit Logging:**  
   Logs `INSTITUTIONAL_POLICY_BROADCAST: <title> (Audience: <roles>, Active: <duration>)`.

---

### Phase 2: User Policy Pop-up Component (`InstitutionalPolicyModal.tsx`)
A dedicated modal rendered globally at the top level of `App.tsx` / `AppShell.tsx`:

1. **Header & Title:**
   - Shield / Landmark icon + **Bold Serif Headline** (`text-xl font-bold text-text-primary`).
   - Badge: `"Official Institutional Directive"` + Date posted.
2. **Visual Image Presentation:**
   - If an image attachment exists, render in a framed, rounded container with zoom/full-preview capability.
3. **Policy Body:**
   - Formatted description text with pleasant line-height and contrast.
   - If a non-image file (e.g. PDF handbook) is attached, show a **"Download Official Attachment (.pdf)"** button.
4. **Acknowledgement Checkbox:**
   - Custom accessible checkbox:
     ```tsx
     <label className="flex items-start gap-3 p-3 rounded-xl bg-forest/10 dark:bg-lavender/10 border border-forest/20 dark:border-lavender/30 cursor-pointer">
       <input
         type="checkbox"
         checked={hasCheckedAcknowledge}
         onChange={(e) => setHasCheckedAcknowledge(e.target.checked)}
         className="mt-0.5 rounded text-signal focus:ring-signal"
       />
       <span className="text-xs font-semibold text-text-primary">
         I have read it, will follow it, and don't show me this again
       </span>
     </label>
     ```
5. **Action Buttons:**
   - Button: **"Close"**
     - **Behavior:**
       ```ts
       const handleClose = () => {
         if (hasCheckedAcknowledge) {
           persistentStore.acknowledgePolicy(currentUser.id, currentPolicy.id);
         }
         setIsVisible(false);
       };
       ```

---

### Phase 3: Trigger & Expiration Validation Engine
On each page load or user session change:
```ts
const activePolicies = documents.filter((doc) => {
  if (doc.category !== 'institutional') return false;

  // 1. Check target audience (Student vs Teacher):
  if (
    doc.targetRoles &&
    !doc.targetRoles.includes(currentUser.role as 'student' | 'teacher')
  ) {
    return false; // Not targeted for this user's role!
  }

  // 2. Check expiration window:
  if (doc.displayDuration === 'until_date' && doc.expiresAt) {
    if (new Date(doc.expiresAt).getTime() < Date.now()) {
      return false; // Time period has ended!
    }
  }

  // 3. Check user acknowledgement:
  const isAcknowledged = persistentStore.hasUserAcknowledged(currentUser.id, doc.id);
  if (isAcknowledged) {
    return false; // User already checked the box and closed!
  }

  return true;
});
```
- If `activePolicies.length > 0`, the first unacknowledged policy modal opens automatically.

---

## 5. Verification Scenarios

| # | Test Scenario | Expected Outcome |
|---|---|---|
| **1** | Admin uploads policy targeting **Students only** | Pop-up appears for Students upon login/reload; **Teachers never see it**. |
| **2** | Admin uploads policy targeting **Teachers only** | Pop-up appears for Teachers; **Students never see it**. |
| **3** | Admin uploads policy targeting **Both Students & Teachers** | Both roles see the pop-up on their respective accounts. |
| **4** | Admin sets "Always" duration + Image + Description | Document saved with `displayDuration: 'always'`, image blob stored in IndexedDB. |
| **5** | User clicks "Close" **WITHOUT** checking the box | Pop-up closes. On browser reload or sign-in, pop-up **re-appears immediately**. |
| **6** | User checks the checkbox and clicks "Close" | Acknowledged state recorded for user ID. On reload, pop-up **never appears again**. |
| **7** | Admin sets cutoff date in the past | Neither student nor teacher sees the pop-up (expired). |
| **8** | Multiple users isolation | Student A acknowledging the policy does not dismiss it for Student B or Teacher. |

---

> [!NOTE]
> This plan covers all aspects of your request. Once you review and approve this document, I will proceed with implementing the code changes across `mockData.ts`, `persistentStore.ts`, `AdminPanel.tsx`, and create the new `InstitutionalPolicyModal.tsx`.

