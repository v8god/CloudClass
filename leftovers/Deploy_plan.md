# CloudClass Full Deployment & Multi-Device Operations Plan (Deploy_plan.md)

> **Document Type:** Production Deployment & Operations Guide  
> **Target Path:** `leftovers/Deploy_plan.md`  
> **System:** CloudClass Academic Coursework & Evaluation Portal  
> **Runtime Target:** Node.js (v24.x built-in `node:sqlite`), SQLite 3, Single-Host HTTP Service  
> **Port Configuration:** Port 3000 (`0.0.0.0:3000`)  
> **Date:** November 2026  

---

## 1. Architecture & Deployment Overview

The CloudClass platform operates as a unified, single-host full-stack system:
- **Frontend:** React 19 Single Page Application (SPA), styled with Tailwind CSS, built with Vite into `frontend/dist`.
- **Backend:** Node.js HTTP REST service listening on `0.0.0.0:3000`, serving both the API (`/api/*`) and static web assets (`frontend/dist`) from a single process.
- **Relational Storage:** SQLite 3 database (`backend/data/cloudclass.db`) powered by native `node:sqlite` (`DatabaseSync`), requiring zero third-party database daemons.
- **File Store:** Server disk repository (`backend/data/uploads/`) storing authentic student submissions, assignment briefs, and institutional policy documents.
- **Authentication:** Administrator-provisioned accounts with cryptographic password hashing via `bcryptjs` (10 rounds).

```
+-------------------------------------------------------------+
| HOST COMPUTER (Primary Server)                              |
| Unified Node.js Server listening on 0.0.0.0:3000            |
| Serves: React Frontend + REST API + SQLite DB + Disk Files  |
+-------------------------------------------------------------+
               │                               │
               ▼ (Wi-Fi / LAN)                 ▼ (Wi-Fi / LAN)
+─────────────────────────────+  +─────────────────────────────+
| DEVICE A (Laptop/Tablet)    |  | DEVICE B (Phone/Another PC) |
| http://<HOST_IP>:3000       |  | http://<HOST_IP>:3000       |
+─────────────────────────────+  +─────────────────────────────+
```

---

## 2. Method 1: Local Host & Multi-Device Wi-Fi / LAN Deployment (Recommended)

This deployment model runs entirely on a single computer within a local network (Wi-Fi or Ethernet LAN) with **zero cloud costs**, **zero external accounts**, and **no AWS setup**.

### Step 1: Build the Application
Open the root project directory:
`c:\Users\Dell\Downloads\ccp project\ccp project\ccp project`

Run the one-click build script:
- Double-click **`build-all.bat`** *(or run `.\build-all.bat` from PowerShell)*.
- This compiles:
  1. Backend TypeScript (`tsc -p backend` &rarr; `backend/dist`)
  2. Frontend React assets (`vite build` &rarr; `frontend/dist`)

### Step 2: Start the Shared Server
- Double-click **`start-shared-server.bat`** *(or run `.\start-shared-server.bat` from PowerShell)*.
- The server will bind to `0.0.0.0:3000` and display the connection URLs:

```text
========================================================
CloudClass Shared Backend & Web Server Active
Port: 3000
========================================================
➜ Local:    http://localhost:3000
➜ Network:  http://192.168.1.7:3000  (Connect from any device)
========================================================
```

> [!IMPORTANT]
> **Windows Firewall Configuration:**  
> When launching for the first time, Windows Defender Firewall may display a security prompt. Check **Private Networks** and click **"Allow access"**.  
> If other devices cannot connect, allow port 3000 via PowerShell:
> ```powershell
> New-NetFirewallRule -DisplayName "CloudClass Server" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
> ```

### Step 3: Connect from Any Device
- **On the Host Machine:** Open a browser and navigate to `http://localhost:3000`
- **On any other device (Laptop, Mobile Phone, Tablet) on the same Wi-Fi:** Open the Network address displayed in the console (e.g. `http://192.168.1.7:3000`).

---

## 3. Method 2: Public Internet Deployment (Global Access Anywhere)

If you need users to access the platform over the internet without being on the same local network:

### Option A: Free Instant Public Tunnel (Zero Setup, No Accounts)
With `start-shared-server.bat` running on port 3000, open a second terminal window and run:

```powershell
npx cloudflared tunnel --url http://localhost:3000
```
*Or with ngrok:*
```powershell
npx ngrok http 3000
```

Cloudflare or ngrok will instantly generate a public HTTPS URL:
`https://<subdomain>.trycloudflare.com`  
Share this URL with any user in the world to access the platform.

### Option B: Cloud Hosting (Render, Railway, or Linux VPS)
The project includes a root `package.json` with standard build and start scripts:
1. Push the workspace repository to GitHub.
2. In **Render** or **Railway**, create a new **Web Service**.
3. Configure the build and start commands:
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Environment Variable:** `PORT=3000`
4. Attach a persistent storage volume to `/backend/data` so that `cloudclass.db` and the `/uploads` directory persist between deployments.

---

## 4. Default Seed Accounts & Credentials

The shared SQLite database is seeded with baseline institutional accounts (pre-hashed with `bcryptjs`):

| Role | Email | Password | Primary Landing View |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@cloudclass.edu` | `Passcode123!` | `/admin` (User provisioning, courses, audit logs) |
| **Teacher** | `pratham@cloudclass.edu` | `Passcode123!` | `/teacher` (Author assignments, review, grade) |
| **Student 1** | `vasundhara@cloudclass.edu` | `Passcode123!` | `/student` (Coursework submission, results) |
| **Student 2** | `aarav@cloudclass.edu` | `Passcode123!` | `/student` (Coursework submission, results) |

> [!NOTE]
> There is **no public sign-up**. New accounts are created strictly by the Administrator via `/admin/users`. When creating a user, the Administrator sets an initial password that can be used immediately from any device.

---

## 5. End-to-End Multi-Device Verification Walkthrough

Follow this sequence to test cross-device data sharing in real time:

| Step | Actor & Device | Action | Verified Result |
| :--- | :--- | :--- | :--- |
| **1** | **Admin (Device 1)** | Log in as `admin@cloudclass.edu` (`Passcode123!`). Navigate to **Users & RBAC** &rarr; **"Invite New User"**. Create student `kavita@cloudclass.edu` with initial password `Passcode123!`. | User record created with bcrypt-hashed password in SQLite. |
| **2** | **Admin (Device 1)** | Navigate to **Courses & Curriculum** &rarr; edit course `CCP-401` enrollments and enroll Kavita. | Enrollment persisted in shared database. |
| **3** | **Student (Device 2)** | Open `http://<HOST_IP>:3000` on another device (phone or laptop). Select **Student Entry** and log in as `kavita@cloudclass.edu` / `Passcode123!`. | User authenticates successfully, lands on `/student`, and sees the `[SHARED HOST]` status pill. |
| **4** | **Teacher (Device 1)** | Sign in as `pratham@cloudclass.edu` (`Passcode123!`). Create coursework *"Lab 5: Distributed Cloud Storage"* and click **"Publish Assignment"**. | Assignment committed with `status = 'published'` in SQLite. |
| **5** | **Student (Device 2)** | Refresh or view dashboard on Device 2. | Lab 5 appears immediately under upcoming coursework. |
| **6** | **Student (Device 2)** | Open Lab 5, select a PDF solution, and click **"Submit Coursework"**. | File is saved in `backend/data/uploads/` on the host, and version 1 is committed. |
| **7** | **Teacher (Device 1)** | Open **Review Submissions** on Device 1. Click **"Download"** next to Kavita's submission. | Authentic PDF submitted from Device 2 downloads onto Device 1. |
| **8** | **Teacher (Device 1)** | Input marks (96/100) and feedback, then click **"Publish Grades"**. | Evaluation committed with timestamp; grade becomes public. |
| **9** | **Student (Device 2)** | Open **My Results** on Device 2. | Score (96/100) and teacher feedback are displayed. |

---

## 6. Operational Maintenance Runbook

### How to Stop the Server
In the command window running `start-shared-server.bat`, press `Ctrl + C` or close the terminal window.

### How to Back Up Application Data
All application records and binary uploads live inside `backend/data/`. To take a full snapshot:
```powershell
Copy-Item "backend\data\cloudclass.db" "backup\cloudclass.db"
Copy-Item -Recurse "backend\data\uploads" "backup\uploads"
```

### How to Reset Database to Initial Seed Baseline
To clear all test submissions and restore the clean default state:
- Double-click **`reset-shared-db.bat`** *(or run `.\reset-shared-db.bat` from PowerShell)*.
- The SQLite file will be re-created and seeded with the default Admin, Teacher, and Student accounts.

### How to Run the Automated Test Suite
- Double-click **`run-tests.bat`** *(or run `npx vitest run --dir backend`)*.
- Executes all 98 automated unit and integration tests, including the end-to-end multi-device workflow suite.

---

## 7. File & Script Reference

| File | Purpose |
| :--- | :--- |
| `start-shared-server.bat` | Starts the unified web and API server on port 3000. |
| `build-all.bat` | Compiles the backend TypeScript and builds the production frontend. |
| `reset-shared-db.bat` | Cleans and resets the SQLite database to the baseline state. |
| `run-tests.bat` | Executes all 98 Vitest integration and unit tests. |
| `backend/dist/server.js` | Compiled single-host Node.js server. |
| `backend/data/cloudclass.db` | Active shared SQLite database file. |
| `backend/data/uploads/` | Server disk directory holding uploaded files. |
| `frontend/dist/` | Production bundle of the React single-page application. |

