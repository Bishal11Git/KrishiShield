# Deploy KrishiShield to AWS

## Before you start

You need a real AWS account with sufficient deployment permissions. Sign in yourself; never share your AWS login, access keys or MFA code. A project deployed on AWS will use your account's resources. Check your Free Tier credits, set a budget alert and understand that budgets do not automatically stop all spending. The demo endpoint is public: use sample data only, not real names, phone numbers or exact field addresses.

Choose **Method A or B**, not both. Method A is the recommended repeatable infrastructure-as-code setup. Method B avoids installing AWS SAM if the submission deadline is close.

## Method A — AWS SAM (recommended)

### 1. Install and verify the tools

- AWS CLI: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- AWS SAM CLI: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html
- Node.js 20+ (22 recommended): https://nodejs.org/

In a fresh terminal:

```bash
aws --version
sam --version
node --version
aws sts get-caller-identity
```

Use your existing authorized AWS profile. If your institution provides IAM Identity Center, ask for the proper login/profile. Do not create root-user access keys. For IAM Identity Center use `aws configure sso` and `aws sso login --profile YOUR_PROFILE`, then add `--profile YOUR_PROFILE` to AWS/SAM commands as needed.

### 2. Create the stack

In the project root (where `template.yaml` is located):

```bash
sam validate
sam build
sam deploy --guided
```

For the prompts:

- Stack name: `krishishield-demo`
- AWS Region: `ap-south-1` (or a region your account supports)
- Confirm changes before deploy: Yes
- Allow SAM CLI IAM role creation: Yes, after reviewing the template
- Confirm publicly accessible API routes: Yes, **only because this is an isolated demo using no personal data**
- Save arguments to config: Yes

Review and approve the resource changes produced by SAM. SAM builds the app with its AWS SDK client dependency, then deploys the Lambda, HTTP API and DynamoDB table. At the end, copy the **WebsiteUrl** output and open it in a browser. The bottom of the app should read **Amazon DynamoDB**, not Local file storage.

If the account has regional restrictions, use the region in which you are authorized. If npm dependency installation fails inside `sam build`, use Method B, which relies on the Node.js Lambda runtime's included SDK v3.

### 3. Prove it is working

- Open the deployed website; submit a test field report, reload, confirm it persists.
- Open Resource desk and copy the demo link. Open that link in a second browser tab.
- Allocate the same pending sample request on both tabs. One can succeed; the second must not decrement stock again. If the second tab refreshes first, it will show Allocated instead of offering the action.
- In DynamoDB console, find the stack's table and inspect the demo item. Show its version and inventory in your video (avoid exposing credentials or account identifiers).
- Use `/api/health` on the deployed URL to verify the storage mode is `Amazon DynamoDB`.

### 4. Clean up after the competition

When the organizers no longer need the public demo:

```bash
sam delete --stack-name krishishield-demo --region ap-south-1
```

Use the same region/profile you deployed with. Verify that CloudFormation deleted the stack and check CloudWatch Logs for any remaining log group. Do not delete your entry before judging if the live URL is required.

## Method B — AWS Console only (quick fallback)

The `docs/krishishield-lambda-console.zip` package contains the Lambda handler, server-side modules and static website. It uses Lambda's runtime-provided AWS SDK v3, so no local npm build is necessary. This method has not been deployed in the development environment; follow the console steps and verify before recording the demo.

### 1. DynamoDB

Open DynamoDB in the AWS Console in a supported region, for example Asia Pacific (Mumbai).

- Create a table named `KrishiShieldWorkspaces`.
- Partition key: `WorkspaceId` (String). No sort key.
- Billing: on-demand capacity.
- Keep other standard defaults unless your account requires otherwise.
- Optional: enable Time to Live using attribute `ExpiresAt` (the app writes a seven-day expiry for demo records).

Wait until the table is Active.

### 2. Lambda function

Open Lambda in the **same region** and choose Create function → Author from scratch.

- Function name: `KrishiShieldDemo`
- Runtime: Node.js 22.x
- Architecture: x86_64
- Execution role: create a new role with basic Lambda logging permissions (or choose an authorized existing equivalent role).

Create the function, upload `docs/krishishield-lambda-console.zip` under the Code tab, then set Runtime settings → Handler to `handler.handler`. Save. Under Configuration → General configuration, set timeout to 15 seconds and memory to 256 MB. Under Environment variables add `TABLE_NAME` = `KrishiShieldWorkspaces`.

### 3. DynamoDB permission for Lambda

Under Lambda Configuration → Permissions, open the execution role in IAM. Add a narrowly scoped inline policy allowing the app to read/write only this table. Substitute the precise table ARN copied from the DynamoDB console:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["dynamodb:GetItem", "dynamodb:PutItem"],
    "Resource": "PASTE_THE_EXACT_DYNAMODB_TABLE_ARN_HERE"
  }]
}
```

Do not replace it with administrator permissions. If your account blocks role changes, ask the authorized account administrator.

### 4. Public demo URL

In Lambda Configuration → Function URL, choose Create function URL and auth type **NONE** if your rules permit a publicly accessible demo. No additional CORS settings are required since the website and API are same-origin. Lambda console normally creates the required resource policy. This URL grants public invocation, so do not put confidential data in it. If suitable concurrency limits are available for your account, configure a conservative limit; otherwise, monitor invocation and billing usage.

Open the generated Function URL. Verify actual DynamoDB storage via `/api/health`, then submit a report and reload. If you get a server error, check the function handler, environment variable, table name, IAM permission, region and CloudWatch Logs.

### 5. Console cleanup

After judging, delete the Function URL, Lambda function, demo DynamoDB table, and any demo-only IAM role/log group you created. Only delete resources you created for this project and do not delete an existing shared role or table.

## Official AWS references

- https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-deploy.html
- https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html
- https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html
- https://docs.aws.amazon.com/lambda/latest/dg/nodejs-handler.html
