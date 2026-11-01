# CloudClass: AWS Cloud Connection & Deployment Guide

This document explains how the CloudClass portal connects to **Amazon Web Services (AWS)** once development is complete, and provides the step-by-step procedure to deploy the serverless infrastructure, backend API, database, and frontend hosting.

---

## 1. High-Level Connection Architecture

When connected to AWS, CloudClass operates on a 100% serverless, zero-maintenance cloud architecture:

```
+-----------------------------------------------------------------------------------------+
|                                    USER BROWSER                                         |
|                                                                                         |
|  1. Loads HTML/JS/CSS        2. Authenticates         3. REST API Calls     4. Direct   |
|     from CloudFront CDN         with Cognito             (Bearer Token)        S3 Upload|
+--------------^-----------------------^------------------------^--------------------^----+
               |                       |                        |                    |
               | (HTTPS)               | (JWT)                  | (JSON)             | (Presigned
               |                       |                        |                     PUT/GET)
+--------------v-------+      +--------v-------+       +--------v-------+   +--------v-------+
|   Amazon CloudFront  |      | Amazon Cognito |       | Amazon API     |   | Amazon S3      |
|     CDN + OAC        |      | User Pool      |       | Gateway        |   | Private Bucket |
+--------------^-------+      +----------------+       +--------^-------+   +----------------+
               |                                                |
+--------------v-------+                               +--------v-------+
|  Amazon S3 Website   |                               | AWS Lambda     |
|  (Static React SPA)  |                               | API Router     |
+----------------------+                               +--------^-------+
                                                                |
                                                       +--------v-------+
                                                       | Amazon RDS     |
                                                       | (PostgreSQL)   |
                                                       +----------------+
```

### Key Cloud Components

1. **Frontend Hosting (Amazon S3 + CloudFront CDN):**
   * The compiled React Single Page Application (`frontend/dist/`) is stored in a private S3 Website Bucket.
   * Amazon CloudFront serves the site globally over HTTPS using **Origin Access Control (OAC)** with custom error rewrites for client-side routing (`/index.html`).
2. **User Identity & Access (Amazon Cognito):**
   * The User Pool manages authentication for Students, Teachers, and Administrators.
   * Issues cryptographically signed JSON Web Tokens (JWT) directly to the browser via Secure Remote Password (SRP) authentication.
3. **API Routing & Authorization (Amazon API Gateway + AWS Lambda):**
   * API Gateway HTTP API validates incoming Cognito JWT access tokens at the cloud perimeter.
   * Validated requests invoke the primary **Node.js 22 Lambda Router** (`backend/dist/index.js`), which enforces role-based business rules defined in `authorize.ts`.
4. **Private Object Storage (Amazon S3):**
   * Student submissions and teacher assignment briefs are stored in a private S3 bucket with **Block Public Access** and **AES-256 Server-Side Encryption**.
   * Lambda issues short-lived (<= 5 min) **Presigned Upload (PUT) and Download (GET) URLs**, allowing direct browser-to-S3 transfers without overloading Lambda payload limits.
5. **Relational Records (Amazon RDS PostgreSQL):**
   * Stores relational schemas: courses, enrollments, assignment specifications, submission receipts, evaluations, and CloudTrail audit logs.

---

## 2. Step-by-Step AWS Deployment Procedure

### Prerequisites
* An active **AWS Account** with administrative permissions.
* **AWS CLI** installed and configured.
* **AWS SAM CLI** installed (`sam --version`).
* **Node.js 22+** and **npm** installed.

---

### Step 1: Configure AWS CLI Credentials
Authenticate your local environment with your AWS account:

```bash
aws configure
```

You will be prompted for:
* **AWS Access Key ID:** `AKIA...`
* **AWS Secret Access Key:** `wJalrXUtnFEMI...`
* **Default region name:** `us-east-1` (or `ap-south-1`)
* **Default output format:** `json`

Verify your identity:
```bash
aws sts get-caller-identity
```

---

### Step 2: Build and Deploy Cloud Infrastructure via AWS SAM
The repository defines the complete cloud infrastructure in `infra/template.yaml`.

```bash
# 1. Build the backend Lambda distribution
cd backend
npm run build

# 2. Build the SAM cloud template
cd ../infra
sam build

# 3. Deploy to your AWS account
sam deploy --guided
```

During the guided deployment prompt, enter:
* **Stack Name:** `cloudclass-dev`
* **AWS Region:** `us-east-1`
* **Parameter Environment:** `dev`
* **Parameter ProjectName:** `cloudclass`
* **Confirm changes before deploy:** `Y`
* **Allow SAM CLI IAM role creation:** `Y`
* **Save arguments to configuration file:** `Y`

Once CloudFormation finishes provisioning, it displays the outputs:

```text
========================= Outputs =========================
Key                 Value
-----------------------------------------------------------
CognitoUserPoolId   us-east-1_xxxxxxxxx
CognitoClientId     xxxxxxxxxxxxxxxxxxxxxxxxxx
ApiGatewayEndpoint  https://xxxxxx.execute-api.us-east-1.amazonaws.com
SubmissionsBucket   cloudclass-dev-submissions-123456789012
WebsiteUrl          https://dxxxxxxxxxxxx.cloudfront.net
WebsiteBucket       cloudclass-dev-website-123456789012
===========================================================
```

---

### Step 3: Connect Frontend to Live AWS Services

Create a `.env.production` file in `frontend/` using the values output from Step 2:

```env
# frontend/.env.production
VITE_API_BASE_URL=https://xxxxxx.execute-api.us-east-1.amazonaws.com
VITE_COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_AWS_REGION=us-east-1
```

Build the production bundle:

```bash
cd ../frontend
npm run build
```

This compiles your TypeScript application into optimized, static production assets in `frontend/dist/`.

---

### Step 4: Upload Frontend to Amazon S3 & CloudFront

Sync the production bundle to the S3 Website Bucket:

```bash
aws s3 sync dist/ s3://cloudclass-dev-website-YOUR_ACCOUNT_ID/ --delete
```

Invalidate the CloudFront CDN cache so the new deployment is available worldwide immediately:

```bash
aws cloudfront create-invalidation \
  --distribution-id YOUR_CLOUDFRONT_DIST_ID \
  --paths "/*"
```

Your CloudClass portal is now fully live and accessible at:
`https://dxxxxxxxxxxxx.cloudfront.net` (or your university custom domain).

---

## 3. Local vs. AWS Cloud Comparison

| System Component | Local / Offline Mode | Live AWS Cloud Deployment |
| :--- | :--- | :--- |
| **Files & Documents** | Browser `IndexedDB` (`blobStorage.ts`) | Private **Amazon S3 Bucket** (`s3.ts`) |
| **Data Records** | Browser `localStorage` (`persistentStore.ts`) | **Amazon RDS PostgreSQL** (`db.ts`) |
| **User Authentication** | Local demo credentials & mock session | **Amazon Cognito User Pool** (SRP Auth) |
| **API Endpoints** | In-browser simulated client state | **Amazon API Gateway** + **AWS Lambda** |
| **Web Hosting** | Localhost Vite dev server (`localhost:5173`) | **Amazon CloudFront CDN** + **S3 Website Bucket** |
| **File Transfer** | Direct browser blob streams | **S3 Presigned PUT / GET URLs** (TLS 1.3) |

---

## 4. Cost Controls & Free Tier Protection

The infrastructure was explicitly configured to adhere to the AWS Free Tier and minimize academic project costs:

1. **Lambda & API Gateway:**
   * 1,000,000 free Lambda invocations per month.
   * 1,000,000 free HTTP API calls per month for the first 12 months.
2. **Cognito:**
   * 50,000 Monthly Active Users (MAUs) are permanently free under the Cognito Free Tier.
3. **S3 Storage:**
   * 5 GB standard S3 storage, 20,000 GET requests, and 2,000 PUT requests free for 12 months.
4. **CloudWatch Log Retention:**
   * The SAM template configures a strict **14-day retention limit** (`RetentionInDays: 14`) on Lambda log groups to prevent unlimited log storage accumulation.
5. **Database (RDS):**
   * Use a `db.t4g.micro` PostgreSQL instance to remain eligible for 750 free hours/month under the AWS 12-month free tier.

---

## 5. Teardown & Resource Cleanup

To remove all provisioned AWS cloud resources when testing or the academic semester concludes:

```bash
# 1. Empty the S3 buckets (AWS will not delete non-empty buckets)
aws s3 rm s3://cloudclass-dev-submissions-YOUR_ACCOUNT_ID/ --recursive
aws s3 rm s3://cloudclass-dev-website-YOUR_ACCOUNT_ID/ --recursive

# 2. Delete the CloudFormation stack
sam delete --stack-name cloudclass-dev
```
