# CloudClass: beginner's guide to putting the project online with AWS

This guide is written for the project as it exists in this repository on **30 October 2026**. It starts with account safety, explains what already works, and gives the deployment order.

## Read this before creating AWS resources

The local website is an **interactive browser-only demo** today. Its sign-in accepts built-in demo identities, its data is stored in that visitor's browser (`localStorage` / IndexedDB), and uploaded files stay in that browser. The real Cognito sign-in, API calls, S3 uploads, and database are not connected to the frontend yet.

The backend handlers and PostgreSQL migration exist, but the current `infra/template.yaml` does **not** create PostgreSQL/RDS or provide the database settings to Lambda. So deploying the current template is not enough to make the assignment workflow a real shared online service. Do not give classmates real passwords or real student submissions using demo mode.

There are two sensible outcomes:

1. **For one or two presentations:** publish the current browser demo online. This is the shortest and lowest-risk route, but each browser has its own data and it is not real Cognito/S3/RDS.
2. **For a real shared application:** finish the app-to-service integration and infrastructure first, then deploy Cognito + API Gateway + Lambda + database + private S3. This is more work and cannot be promised to cost zero.

If the presentation only needs to show the current screens and workflow, start with Path A. If the evaluator expects real accounts, shared records, and S3 uploads, use Path B and complete its code work before deploying.

## What connects to what

```text
Visitor's browser
  └── HTTPS → CloudFront → private S3 website bucket (React files)

Real sign-in (Path B only):
  Browser → Cognito User Pool → JWT token → browser
  Browser → API Gateway (JWT) → Lambda
  Lambda → PostgreSQL database (users, courses, assignments, grades)
  Lambda → private submissions S3 bucket (short-lived signed upload/download links)
  Browser → private submissions S3 bucket (using one of those signed links)
```

The website bucket and submissions bucket have different jobs. The website bucket contains public-to-view (but privately stored) static site files and should only be readable through CloudFront. The submissions bucket contains private uploaded coursework and must never be made public. The browser must never connect directly to PostgreSQL.

## Cost reality and safest account choice

AWS prices, free offers, and which services a new account may use depend on the account plan, region, and date. Check the account's Billing pages and AWS Pricing Calculator before deployment. As of the date on this guide, AWS describes a **Free account plan** for eligible new customers with credits and a limited selection of services; it says no charges are incurred on that plan unless you upgrade or activate paid-only services. Existing AWS customers may not qualify. [AWS Free Tier plans and offers](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html) · [AWS Free Tier FAQ](https://aws.amazon.com/free/free-tier-faqs/)

An AWS Budget is an alert, **not a hard spending cap**. Billing data and notifications can be delayed, so a zero-spend guarantee requires avoiding billable resources and checking the billing console. CloudFront, storage, data transfer, logs, alarms, database compute/storage, and related resources may incur charges. RDS instances bill for running time and storage; stopping a database does not remove every possible storage/backup charge. [Amazon RDS pricing](https://aws.amazon.com/rds/pricing/) · [AWS Budgets alert behavior](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html)

For a short student presentation, Path A is the budget-first option. If you choose Path B, use only test data, keep the stack for the shortest time, and tear it down immediately after the demonstration. Do not deploy a NAT Gateway for this small project without first checking its hourly and data-processing charges. Do not assume “Free Tier” makes every resource free.

## Path A — put the current demo online for a presentation

This publishes the existing frontend bundle. It does **not** turn the mock sign-in or browser-local records into Cognito, shared user accounts, database records, or S3 uploads.

### A1. Create and secure an AWS account

1. Go to [AWS account signup](https://aws.amazon.com/resources/create-account/). If AWS offers a **Free account plan** and you qualify, choose it for experimentation. Read the plan restrictions on the signup page; do not upgrade to a Paid plan merely to get past a restriction without deciding whether the bill risk is acceptable.
2. Use an email address and phone number you control. AWS may request a payment method for verification. Confirm the terms shown on your own signup screen; eligibility and requirements vary.
3. Sign in as the **root user** once. Turn on MFA (prefer an authenticator app or security key). Do not use the root user for day-to-day work and do not create root access keys.
4. Open **Billing and Cost Management → Budgets → Create budget**. Create a monthly cost budget with an email alert at a small amount you can tolerate (for example, USD $1). Add an alert at 50%, 80%, and 100% if the screen offers thresholds. Confirm the email subscription. Remember: alerts are not a spend lock. [AWS: create a budget](https://docs.aws.amazon.com/cost-management/latest/userguide/bcm-lite-create-a-budget.html)
5. Open **Billing → Free Tier / Credits** and note the plan, remaining credits, expiration, and any services/limits allowed. Check **Bills** during and after every deployment.
6. Choose one AWS region and keep it throughout. The repository's old sample command uses `us-east-1`; you may use another region only after checking service availability and costs. CloudFront is global, but the API, Cognito, Lambda, and database are regional.

### A2. Prepare the project on your computer

1. Install a current Node.js LTS release, Git, and a code editor. The project has separate `frontend` and `backend` folders. For this static demo only, backend tools are not needed.
2. Open PowerShell in the repository folder:

   ```powershell
   cd "C:\Users\Dell\Downloads\ccp project\ccp project\ccp project"
   cd frontend
   npm.cmd install
   npm.cmd run build
   ```

3. Confirm `frontend\dist\index.html` exists. The deployable website files are in `frontend\dist`, not in the source folder.
4. For a local rehearsal, run `npm.cmd run dev` from `frontend` and open `http://localhost:5173`. The app's saved data is per browser profile; clear the app's site data / local storage before rehearsing from a clean start.

### A3. Publish the static site through AWS

The current SAM template already describes a private website bucket and CloudFront, but the current SAM deployment is bundled with an incomplete backend template. Do **not** deploy that whole template just to host Path A. Create only the static hosting resources, ideally in a separate small SAM template (or use AWS Amplify Hosting if your account plan offers it). This guide keeps CloudFront's distribution and S3 bucket private-origin access via Origin Access Control (OAC); do not enable S3 website hosting or public bucket access.

If using the AWS Console for a one-off static presentation, the safe resource shape is:

1. Create an S3 bucket with a globally unique name, in your chosen region. Keep **Block all public access ON**. Enable default encryption. Do not enable static website hosting.
2. Create a CloudFront distribution with the S3 bucket as an **S3 origin** (not the S3 website endpoint). Create/attach an **Origin Access Control** that signs origin requests. Set default root object to `index.html`, redirect viewers to HTTPS, and allow only `GET`/`HEAD` for the site.
3. Allow CloudFront to read the bucket by adding the bucket policy CloudFront prompts you to add. Verify the policy names the specific distribution. Do not add a public `Principal: "*"` read policy.
4. Upload the *contents* of `frontend\dist` to the bucket root, including `index.html` and the generated assets folder. Do not upload the `dist` folder as an extra enclosing folder.
5. Wait for CloudFront to finish deploying. Open its `https://...cloudfront.net` domain in a private/incognito browser and confirm the app loads and refresh works on a nested route.
6. In the sign-in screen use the built-in demo role presets. Do not interpret the “Cognito” label or mock confirmation messages as proof that Cognito is connected.
7. Before leaving the site online, decide how long it needs to remain published. When the presentation period ends, disable/delete the CloudFront distribution (wait for the disable operation to finish), empty the website bucket, delete the bucket, and check Billing for remaining resources.

**Cost note:** a private S3 origin plus CloudFront may still have request/data-transfer charges, even for a short demo; verify current rates and account-plan eligibility first. For a genuinely zero-bill static demo, use the local site during the presentation or a hosting service that explicitly meets your budget requirements. AWS Budgets alone cannot guarantee a $0 bill.

## Path B — make it a real shared cloud application

This is the architecture the project describes, but it requires application and infrastructure work before deployment. The order matters because each service needs IDs/URLs from the previous step.

### B1. Complete the missing application connections first

Do not start by clicking through AWS resource creation. First implement and verify these changes in the project:

1. **Frontend Cognito sign-in:** replace `frontend/src/lib/auth.ts` demo token generation with a Cognito-supported browser authentication flow. Use a public app client with **no client secret**. The Cognito User Pool ID, app client ID, and region are public configuration values; never put AWS access keys or a client secret in Vite variables.
2. **API client:** add a shared frontend API client that reads the real Cognito session token and calls the API Gateway URL with `Authorization: Bearer <JWT>`. Remove UI assumptions that the role is selected locally; fetch the user's actual role/profile from `GET /me`.
3. **Replace browser-only records:** the screens currently use `persistentStore.ts`, `mockData.ts`, and `blobStorage.ts`. Connect course, assignment, enrollment, submission, grade, and admin actions to the backend endpoints. CloudClass's production data must be shared through the API/database, not saved in each user's browser.
4. **Real file flow:** request a presigned URL from the API, upload the selected file directly to the private submissions bucket, then call the finalize endpoint. Download using the API's short-lived presigned GET link. The current frontend stores file blobs in IndexedDB instead.
5. **Seed/identity linking:** create Cognito users and store their actual Cognito `sub` values in the database's `users.cognito_sub`. The backend uses that mapping to get the database role. A Cognito user without a matching active database row should be denied.
6. **Database provisioning/config:** add a PostgreSQL resource or explicitly chosen database to IaC; configure Lambda's DB host/name/user/password securely; run `backend/src/migrations/001_initial_schema.sql`; seed test users/courses/assignments; allow only the Lambda security group to connect to the database port.
7. **Lambda packaging:** package backend runtime dependencies (`pg` and AWS SDK modules as required) with the Lambda artifact. The current SAM `CodeUri: ../backend/dist/` points at compiled files only; verify the built deployment artifact contains everything Lambda needs.
8. **Template completion:** add required database/VPC/security/secret configuration and Lambda policies; configure the static frontend build's API/Cognito settings; add and verify CORS for the final CloudFront origin and S3 presigned requests. Restrict submissions S3 CORS to the site origin and required methods/headers instead of `*` before real use.
9. **Fix route coverage:** the HTTP API template has a `/{proxy+}` route but the code also handles `/me` and API Gateway's catch-all route does not necessarily match the root path. Add an explicit route where needed and verify every frontend API request path is routed.
10. **Prove it locally/in a nonproduction stack:** run the existing backend tests and add end-to-end checks for Cognito JWT → API Gateway → Lambda → database, S3 upload/finalize/download, and forbidden cross-user access. The README's 88 backend tests are not evidence that AWS deployment works.

Until these are complete, Cognito, S3, and the database are **not connected end-to-end**, even though AWS resources are described in the architecture/template.

### B2. Account, tools, and cost checks

1. Complete Path A1 account security and budget steps first.
2. Check the selected account plan allows the services in this path. If it blocks RDS, CloudFront, or any required service, stop and decide on an explicitly supported alternative; do not upgrade by accident.
3. Install **AWS CLI v2** and **AWS SAM CLI** using the official AWS instructions for Windows. Install Docker Desktop if your SAM build method requires a container build. Verify with:

   ```powershell
   aws --version
   sam --version
   ```

4. Create a non-root IAM Identity Center / least-privileged deployment identity following AWS's current instructions. Grant only the permissions needed to deploy this stack. Sign in with the AWS CLI's supported SSO flow, then verify the account and region:

   ```powershell
   aws sts get-caller-identity
   aws configure get region
   ```

   Do not paste credentials into source files or commit credentials. Do not use root keys.
5. Use AWS Pricing Calculator to estimate the chosen database and data transfer in the exact region. The database is the largest likely cost risk because a provisioned instance can bill while running. For a short-lived course demo, choose a database design only after agreeing on its hourly/storage cost; a budget notification is not approval to spend.

### B3. Prepare the backend and infrastructure

After the code/template gaps in B1 are resolved and reviewed:

1. Set the same AWS region in the CLI, SAM deployment, Cognito, database, and S3 configuration.
2. Build the backend from the `backend` directory and confirm the deployment artifact includes compiled `dist` plus required runtime dependencies:

   ```powershell
   cd "C:\Users\Dell\Downloads\ccp project\ccp project\ccp project\backend"
   npm.cmd ci
   npm.cmd run build
   ```

3. Build the frontend with the *public* deployment configuration pointing to the intended Cognito region/user-pool/client ID and API URL (after the stack outputs those values):

   ```powershell
   cd ..\frontend
   npm.cmd ci
   npm.cmd run build
   ```

   Vite embeds `VITE_...` values into downloadable browser files. Only non-secret identifiers/URLs belong there.
4. Validate the completed infrastructure template and build it:

   ```powershell
   cd ..\infra
   sam validate --lint
   sam build
   ```

5. Review the change set/template carefully. Confirm there is no NAT Gateway, public database, public submissions bucket, overly broad IAM policy, or unexpected always-on resource. Confirm names include a project/environment suffix and tags.

### B4. Deploy in dependency order

The final SAM template should create these connections as one repeatable stack (or in explicitly documented stacks):

1. **Cognito User Pool + public web app client:** email sign-in; self-registration disabled; no client secret. Keep the User Pool issuer and App Client ID for API configuration.
2. **Private submissions S3 bucket:** Block Public Access enabled, encryption enabled, TLS-only bucket policy, narrow CORS for the CloudFront site origin. Store no website files here.
3. **PostgreSQL database + networking + secret:** database private; no public endpoint; database credentials in Secrets Manager or SSM SecureString. Lambda reaches the DB on the required port. Avoid NAT for this architecture unless needed and cost-approved; check the chosen AWS service's VPC networking requirements.
4. **Lambda execution role + API function:** role can read the DB secret, connect to the DB, and access only the submissions bucket objects needed for signing/HEAD. Set `DB_HOST`, `DB_NAME`, secret reference, `SUBMISSIONS_BUCKET`, and region through IaC.
5. **API Gateway HTTP API:** Cognito JWT authorizer uses the User Pool issuer and web client audience. Route all supported methods/paths to Lambda. CORS allows only the final website origin plus localhost for development.
6. **Website S3 bucket + CloudFront OAC:** private bucket, CloudFront-only read policy, HTTPS redirect, SPA fallback to `/index.html`.
7. **Logs and monitoring:** set short log retention, avoid logging passwords/tokens/presigned URLs, and only create alarms after checking their pricing/eligibility.

For the *completed* template, deploy with SAM's guided flow, choosing the exact region and a unique stack name. Do not reuse the README's old `sam deploy` command until the template and package have been repaired; its current command cannot create the missing database or deploy a connected frontend.

After the stack is created, save these outputs (they are identifiers, not secrets):

- Cognito User Pool ID and App Client ID
- API Gateway HTTPS URL
- private submissions bucket name
- website bucket name and CloudFront distribution ID/domain
- database endpoint (keep credentials secret)

### B5. Configure users and database records

1. Apply `backend/src/migrations/001_initial_schema.sql` to the newly created database using an approved secure connection path. Do not open PostgreSQL to `0.0.0.0/0` just to make migration easier. Use a temporary controlled admin connection / migration runner and remove it afterward.
2. Create the initial administrator in Cognito. Use a unique temporary password and require the user to set a real password at first sign-in.
3. Obtain that user's Cognito `sub` from a verified Cognito sign-in/token or the Cognito user record. Insert a corresponding active `users` database record with that exact `cognito_sub` and intended `admin` role. Repeat for teacher/student demo accounts. The database role is the authorization source of truth.
4. Add course and enrollment records referencing those database user IDs. Keep all demonstration records synthetic.
5. Sign in through the deployed frontend and verify `GET /me` returns the correct DB-backed role. A valid Cognito token by itself must not grant a role.

### B6. Upload the website and connect it to the API

1. Rebuild the frontend with the deployed API URL and Cognito identifiers.
2. Upload the **contents** of `frontend\dist` to the private website bucket. Use the AWS CLI or a deployment script with the verified bucket name; avoid accidentally syncing into a nested `dist` key prefix.
3. Invalidate CloudFront's cached `index.html` after publishing a new build, if needed.
4. Confirm API Gateway CORS allows the exact CloudFront domain and that the submissions bucket CORS allows the same origin for `PUT`, `GET`, and required signed-request headers.
5. Test the full story from separate browser profiles: administrator creates account/course/enrollment; teacher creates and publishes assignment; student uploads file and gets receipt; teacher downloads/grades/publishes; student sees only the published result.

### B7. Teardown immediately after the demo

1. Save any synthetic evidence/screenshots you need. Never retain real student files just for a presentation.
2. Delete the SAM stack using the exact stack name and region shown in CloudFormation. For example, only after verifying those values:

   ```powershell
   sam delete --stack-name cloudclass-demo --region us-east-1
   ```

3. If stack deletion fails because a bucket contains objects, empty **only the verified CloudClass demo bucket** and retry deletion. Confirm you are not deleting another project's bucket.
4. Check CloudFormation has no remaining stack resources; check S3 buckets, CloudFront distributions, RDS databases/snapshots, NAT Gateways, Elastic IPs, Secrets Manager secrets, CloudWatch log groups, and API resources for leftovers. Remove only resources created for this demo.
5. Open Billing → Bills and Cost Explorer after usage data refreshes. Budgets can update at least daily, so check again the next day. Confirm there is no resource still running and note any final charge/credit usage.

## Common mistakes to avoid

- Deploying the README's SAM command and assuming it creates a working product. The current template has no database resource/config, and the frontend remains mock/local-storage based.
- Making the submissions S3 bucket public to “fix” upload/download. Keep it private and use short-lived presigned URLs.
- Putting AWS access keys, database passwords, or Cognito app-client secrets in the frontend. A browser app cannot keep secrets.
- Using an S3 website endpoint for private content, or enabling public access to the website bucket. Use CloudFront OAC.
- Opening PostgreSQL to the internet, putting secrets in `.env` committed to Git, or using the AWS root user for deployment.
- Believing a budget email will stop charges, or leaving CloudFront/RDS resources running after a short demo.
- Treating the mock demo users or browser-local submissions as production identity or data.

## Official AWS references

- [Create an AWS account](https://aws.amazon.com/resources/create-account/)
- [AWS Free Tier plans and offers](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html)
- [Create a cost budget](https://docs.aws.amazon.com/cost-management/latest/userguide/bcm-lite-create-a-budget.html)
- [AWS Budgets best practices and alert timing](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html)
- [Amazon RDS pricing](https://aws.amazon.com/rds/pricing/)
- [AWS Pricing Calculator](https://calculator.aws/)
- [AWS SAM documentation](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html)
- [CloudFront private S3 origin with OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
- [Cognito User Pools](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html)

