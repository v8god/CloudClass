# Temporary AWS Academy Sandbox Deployment

This deploys **only the existing React demo frontend** to S3 and CloudFront. It is an isolated sandbox path; it does not change the production SAM template in `infra/`.

The site uses the frontend's built-in sample data, demo sign-in, browser storage, and browser-side file storage. The backend, Cognito, API Gateway, and PostgreSQL are not deployed by this procedure. Do not use real student accounts, grades, or coursework here. The demo sign-in is not server-side authentication.

## Requirements and lab constraints

- Start the AWS Academy lab and wait for **Lab status: ready**.
- Work in **us-east-1**. The lab session deletes its AWS resources when its timer expires.
- The template uses S3, CloudFront, and CloudFormation, which are listed in the lab's supported services. If the lab account rejects a particular operation, keep the error text and check with the instructor; account policies can be narrower than the service list.
- CloudFront supplies an HTTPS `cloudfront.net` address using its default certificate. This is not a custom domain or a personal/academic certificate.

## Deploy from the Lab IDE

Open the Lab IDE using the lab's `LabIDEURL`, open a terminal, and get this project into the IDE workspace. Then run:

```bash
cd "ccp project/frontend"
npm ci
npm run build
cd ..
aws cloudformation deploy \
  --template-file sandbox/template.yaml \
  --stack-name cloudclass-sandbox \
  --region us-east-1
```

Get the generated bucket name and upload the production build:

```bash
CCP_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name cloudclass-sandbox \
  --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteBucketName'].OutputValue" \
  --output text)
aws s3 sync frontend/dist "s3://${CCP_BUCKET}/" --delete --region us-east-1
```

CloudFront may take several minutes to finish its first deployment. Print the HTTPS site URL with:

```bash
aws cloudformation describe-stacks \
  --stack-name cloudclass-sandbox \
  --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteURL'].OutputValue" \
  --output text
```

Open that URL and sign in using the demo account buttons. The frontend's demo account credentials are also documented in the project's main README. App data is stored in each visitor's browser, so users do not share changes and browser data is not retained by the sandbox after the lab ends.

If you upload a new build and still see the old page, invalidate the CloudFront cache. First retrieve the distribution ID:

```bash
CCP_DISTRIBUTION=$(aws cloudformation describe-stacks \
  --stack-name cloudclass-sandbox \
  --region us-east-1 \
  --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" \
  --output text)
aws cloudfront create-invalidation \
  --distribution-id "$CCP_DISTRIBUTION" \
  --paths '/*'
```

## Remove the stack before ending the lab

The lab eventually deletes resources automatically, but remove the stack yourself after your demo if the lab allows it:

```bash
aws cloudformation delete-stack \
  --stack-name cloudclass-sandbox \
  --region us-east-1
aws cloudformation wait stack-delete-complete \
  --stack-name cloudclass-sandbox \
  --region us-east-1
```

This sandbox deployment gives you a live HTTPS URL to demonstrate. It does not itself issue a course certificate; check the AWS Academy course page or instructor for the certificate requirements.
