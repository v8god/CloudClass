# CloudClass on AWS Elastic Beanstalk: a short-demo guide

**Prepared:** 31 October 2026  
**Purpose:** Explain what your friend may mean by “AWS sandbox + Elastic Beanstalk,” whether it fits CloudClass, and how to publish the current website for a short demonstration.

## Recommendation first

Elastic Beanstalk (EB) is a reasonable way to put the current CloudClass **demo website** on a public AWS URL, especially if your college gives you an AWS Academy Learner Lab or another AWS sandbox with a budget. For that use, deploy only a **single-instance Node.js environment** and host the built React files from it.

It is **not automatically a free web-hosting service**. AWS does not add a separate Elastic Beanstalk fee, but you pay for the AWS resources Beanstalk creates, especially the EC2 virtual machine. A single-instance environment runs continuously while it exists. A school sandbox may cover that usage up to its own budget and service restrictions; do not assume that it does until you check. [Elastic Beanstalk pricing](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/), [Node.js quick start and resources created](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/nodejs-quickstart.html)

**Project limitation:** this publishes the current browser-based demo. Login, assignments, and records still use demo identities and that visitor's browser storage. It does not connect the site to Cognito, the CloudClass API, PostgreSQL, or the private submissions bucket. See [AWS_DEPLOYMENT_GUIDE.md](AWS_DEPLOYMENT_GUIDE.md) for the separate real-backend integration work.

For a presentation you can host it while you need it, send the EB URL, and terminate the environment immediately afterward. If you need the site available for a month and a half, leaving an EC2 instance running for that whole time is unlikely to be the cheapest route unless the school sandbox explicitly covers it. The built-in EB domain also belongs to the running environment; termination takes the site offline.

## What “sandbox” probably means

Ask your friend or instructor which of these they used:

1. **AWS Academy Learner Lab:** a school/course-provided AWS learning account. AWS describes Learner Lab as a sandbox available through AWS Academy. The course/lab controls the budget, allowed services, time, and access. Check the learner portal's current instructions and remaining budget before creating anything. [AWS Academy](https://aws.amazon.com/training/awsacademy/)
2. **AWS Builder Center workshop sandbox:** AWS describes time-limited sandbox environments available from eligible workshops. This is tied to a workshop, so it may not suit keeping a project URL online for weeks. [AWS Builder Center sandbox announcement](https://aws.amazon.com/about-aws/whats-new/2026/07/aws-builder-center-sandbox/)
3. **A personal AWS account / Free account plan:** this is not the same thing as an isolated school sandbox. Free offers and account eligibility vary, and services outside the offer can cost money. Review account plan, credits, and Billing before deploying. [AWS Free Tier plans](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html)

Before proceeding, ask your instructor/friend: “Is this AWS Academy Learner Lab, and can I use Elastic Beanstalk/EC2? What is my remaining budget, when does the lab expire, and do resources persist when I end the session?” Use the answer from the actual lab portal/instructor; do not infer the rules from another student's lab.

**The lab is not the app's hosting service.** It is the account/access/budget context. Elastic Beanstalk creates the website environment inside that AWS account. Ending or expiring a lab session does not make a safe cleanup plan; terminate the Beanstalk environment yourself and verify the underlying resources are gone.

## How Elastic Beanstalk works

You upload an application bundle. Beanstalk provisions and manages resources in your AWS account. For a simple single-instance Node.js app, that normally includes an EC2 instance and its security group; Beanstalk provides a URL such as `cloudclass-demo.us-east-1.elasticbeanstalk.com`. The browser requests that URL, the EC2-hosted Node server returns the React files, and React runs in the visitor's browser.

```text
Your computer: Vite build → ZIP bundle
                              │ upload
                              ▼
Elastic Beanstalk environment → EC2 instance → Node.js static-file server
                                                   │
                                                   ▼
                                         Visitor's web browser

Current CloudClass sign-in/data/files remain in each visitor's browser.
```

Choosing **Single instance** avoids the load balancer used in a typical load-balanced environment, reducing moving parts and potential cost. It still uses a running EC2 instance. The EB Node.js platform forwards HTTP traffic to your application on port `8080` by default (use the `PORT` environment variable so the app can honor the platform setting). [Node.js quick start](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/nodejs-quickstart.html), [Node.js platform](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/create_deploy_nodejs.container.html)

## Before you start

- You have a confirmed sandbox/account and know its limits and allowed services.
- You have permission to use Elastic Beanstalk and EC2 in it.
- You have Node.js/npm and Git installed on Windows.
- You have a working local frontend (`npm.cmd run dev` from `frontend`; normally `http://localhost:5173`).
- You understand this guide publishes **demo mode**, not real shared accounts/files/data.
- You have no real student data in the demo.

If you use a personal account instead of a school sandbox, turn on root MFA, avoid root for deployment, and create a small billing alert before creating the environment. An alert is not a spending cap. Do not enter payment details or upgrade an account plan just because a tutorial says to.

## Part 1 — build the website locally

Open PowerShell. Adjust the project path if yours differs:

```powershell
$project = "C:\Users\Dell\Downloads\ccp project\ccp project\ccp project"
Set-Location "$project\frontend"
npm.cmd install
npm.cmd run build
```

Confirm the build generated `frontend\dist\index.html`. These are the static React files we will serve. We will prepare a **separate deployment folder under your temporary directory**; this avoids changing the existing project files.

## Part 2 — prepare a minimal Node.js static server bundle

In the same PowerShell window, create a temporary bundle folder and copy the built site:

```powershell
$bundle = Join-Path $env:TEMP "cloudclass-eb-demo"
New-Item -ItemType Directory -Force -Path $bundle | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $bundle "dist") | Out-Null
Copy-Item "$project\frontend\dist\*" (Join-Path $bundle "dist") -Recurse -Force
```

Create a `package.json` in that temporary folder:

```powershell
@'
{
  "name": "cloudclass-eb-demo",
  "version": "1.0.0",
  "private": true,
  "type": "commonjs",
  "scripts": { "start": "node server.js" },
  "dependencies": { "express": "4.21.2" }
}
'@ | Set-Content -Encoding utf8 (Join-Path $bundle "package.json")
```

Create `server.js` in that same temporary folder. This small server returns `index.html` for React routes and the built files for asset requests:

```powershell
@'
const express = require("express");
const path = require("node:path");

const app = express();
const dist = path.join(__dirname, "dist");
const port = Number(process.env.PORT) || 8080;

app.use(express.static(dist));
app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
app.listen(port, "0.0.0.0", () => {
  console.log(`CloudClass demo listening on ${port}`);
});
'@ | Set-Content -Encoding utf8 (Join-Path $bundle "server.js")
```

The ZIP must contain `package.json`, `server.js`, and `dist\index.html` at its **top level**. Do not zip the parent folder so the files become nested one level too deep.

### Optional local check of this deployment wrapper

Install the server dependency in the temporary folder and start it:

```powershell
Set-Location $bundle
npm.cmd install
npm.cmd start
```

Open `http://localhost:8080` and make sure the page and a nested React route load. Stop it with **Ctrl+C** before continuing. (This check is optional; it doesn't test AWS.)

## Part 3 — create the Beanstalk environment in the AWS console

Console names can move around as AWS updates its interface. Use the following choices when the corresponding screen appears:

1. Sign in to the AWS account supplied by your instructor/sandbox. Select the sandbox's permitted region.
2. Open **Elastic Beanstalk** and choose **Create application**.
3. Application name: `cloudclass-demo`.
4. For the application code, choose **Upload your code** / **Create and upload a new version**. You can upload after preparing the ZIP in Part 4; if the wizard demands code now, create the application first and then create an environment from the uploaded version.
5. Platform: choose the current **Node.js** managed platform based on **Amazon Linux 2023** (use the currently offered supported Node.js version). Do not use a retired platform.
6. Environment tier: **Web server environment**.
7. Preset / capacity: choose **Single instance** / **Single instance (free tier eligible)** if offered. Avoid **High availability**, **Load balanced**, or an Auto Scaling group for this presentation.
8. For service access, create/select the Elastic Beanstalk service role and EC2 instance profile only if the sandbox permits it. In a school lab, roles may be pre-created or IAM role creation may be blocked; follow the course guide or ask the instructor rather than trying to bypass that restriction.
9. Keep the default VPC/network unless the course lab says otherwise. Do not create NAT gateways, a load balancer, RDS, or a custom domain for this demo.
10. Review the summary and check that this is a single-instance environment. Then create it. Wait until the environment health is green/ready.

If you see an instance type, use only a type expressly allowed by the lab and eligible under your account's current offer. “Free tier eligible” text is not a guarantee that it is free in your account or region. Review the lab budget before confirming.

## Part 4 — ZIP and deploy the bundle

Run in PowerShell:

```powershell
Set-Location $bundle
$zip = Join-Path $env:TEMP "cloudclass-eb-demo.zip"
if (Test-Path $zip) { Remove-Item -LiteralPath $zip }
Compress-Archive -Path (Join-Path $bundle "*") -DestinationPath $zip
```

In Elastic Beanstalk:

1. Open the `cloudclass-demo` application and its **single-instance environment**.
2. Choose **Upload and deploy** (or **Upload and deploy application version**).
3. Select the ZIP file at the temporary path shown by `$zip` in PowerShell. Set a version label such as `demo-1`.
4. Deploy and wait for the environment to return to healthy/ready.
5. Open the environment URL shown in the console. It should be an HTTPS URL ending in `elasticbeanstalk.com` (if the console shows HTTP only, do not submit passwords or real data there; use the HTTPS option/redirect if available and verify the resulting address).
6. Test in a private browser window. Confirm the home/sign-in screen, role presets, navigation, sample workflow, and refresh on a nested route.
7. Share only the environment URL. Tell viewers it is a **demo** and that browser-local changes are private to their browser.

When frontend source changes, repeat Part 1, replace the temporary bundle's `dist` files with the new build, recreate the ZIP, and upload a new EB application version.

## Part 5 — understand what the URL does and does not provide

### It does provide

- A website reachable from outside your laptop while the EB environment is running.
- A managed way to deploy a Node.js web application to EC2.
- An AWS-generated environment URL; you don't need to buy a domain for a short demo.

### It does not provide for this project today

- **Cognito login:** `frontend/src/lib/auth.ts` creates mock sessions. Its demo password is not verified by a real identity service.
- **Shared records:** `frontend/src/lib/persistentStore.ts` and the React app store app data in browser storage. One viewer cannot see another viewer's browser data.
- **S3 file uploads:** `frontend/src/lib/blobStorage.ts` saves blobs in IndexedDB. The screens do not use the backend presigned-upload flow.
- **A working PostgreSQL API:** backend Lambda handlers expect API Gateway event objects. The current EB bundle above only serves the frontend; it does not run these handlers or create an HTTP API server.

To turn it into a real shared site, the frontend needs to call real APIs, authentication must use Cognito JWTs, the server must expose the routes over HTTP and authorize users, file handling must use presigned private S3 links, and the database must be provisioned/configured securely. Elastic Beanstalk can host an adapted Node/Express backend, but the EC2 instance, database, S3, and Cognito still need configuration and may incur charges. This is a separate implementation and deployment task.

## Part 6 — important sandbox and cost rules

- A single-instance environment keeps its EC2 instance running. If it stays online for six weeks, the instance can accrue usage for six weeks.
- AWS says Elastic Beanstalk has no separate service fee; it bills the resources used underneath. [AWS Elastic Beanstalk pricing](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/)
- AWS Learner Labs / course sandboxes have their own budget, time/access rules, and restrictions. Do not copy your friend's account setup or assume the remaining credit is the same.
- Stopping/ending a lab session is not a substitute for deleting the application's resources. Confirm cleanup in the AWS console.
- **Terminate the environment after the presentation** to stop the EC2 environment charges. The environment URL will stop working. AWS notes that terminating an environment does not necessarily remove application versions, retained databases, or CloudWatch logs; inspect remaining resources. [Terminate an environment](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.terminating.html)
- Pausing is not available for a single-instance environment in the same way as a load-balanced environment; single-instance environments always run one instance. [Pause/resume limitations](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/environment-management-pause.html)

## Part 7 — remove the environment after the demo

Do this as soon as you no longer need the website URL:

1. In Elastic Beanstalk, select the **CloudClass demo environment**, then **Actions → Terminate environment**. Confirm the exact environment name before confirming.
2. Wait until the environment is terminated. Do not just close the browser or end the lab session.
3. Open EC2 in the same region and check that the environment's instance is terminated. Check **Load Balancers**, **Auto Scaling Groups**, and **Elastic IPs** for any CloudClass-demo leftovers. The single-instance preset should not require a load balancer.
4. Check S3 for the Beanstalk application-version bucket/objects and CloudWatch for retained log groups/application logs. Remove demo-only leftovers if your account permissions allow and you no longer need them.
5. If you later add RDS, terminate/delete the database too, and inspect snapshots/backups. A separate/external RDS instance is not necessarily deleted when the EB environment is terminated. [EB and external RDS lifecycle](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/AWSHowTo.RDS.html)
6. Check the sandbox dashboard's budget/spend view and confirm the environment and related resources are gone. In a personal account, check Billing again after usage data has refreshed.

## Which option should you use?

| Need | Best fit |
|---|---|
| Show the current UI once or twice using mock demo accounts | **Elastic Beanstalk single instance in a school sandbox**, if that lab permits it and has budget; terminate right after the demo |
| Keep a link online for weeks at the lowest possible cost | Compare a static host (S3 + CloudFront or other eligible static hosting) against EB using the current account's pricing; avoid an always-running EC2 instance unless credits cover it |
| Show actual separate logins, shared records, database authorization, and real file upload | Finish the real backend integration first. EB can host a Node API after adaptation, but it does not automatically connect Cognito, PostgreSQL, or S3 |
| Guarantee no charge on a personal account | Do not deploy paid-resource infrastructure. A Budget alert cannot guarantee zero spend |

For your stated short presentation, my recommendation is: **ask whether your friend used an AWS Academy Learner Lab; if your instructor grants one and its remaining budget covers an EC2 single-instance EB environment, use the demo-only path above and terminate it after the presentation.** If no sandbox is available, do not assume EB will be free. Use a hosting option whose cost/limits you have checked, or present locally.

## Official AWS references

- [Elastic Beanstalk: overview and pricing model](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/)
- [Node.js Quick Start (create, deploy, inspect resources, clean up)](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/nodejs-quickstart.html)
- [Node.js platform configuration and application port](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/create_deploy_nodejs.container.html)
- [Elastic Beanstalk termination](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.terminating.html)
- [Elastic Beanstalk pause/resume limits](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/environment-management-pause.html)
- [Elastic Beanstalk with RDS lifecycle](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/AWSHowTo.RDS.html)
- [AWS Academy](https://aws.amazon.com/training/awsacademy/)
- [AWS Free Tier plan information](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html)

