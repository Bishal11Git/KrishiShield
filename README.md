# KrishiShield

**Predict cold. Protect crops. Coordinate resources.**

Winter Hacks 2026 • Team UniverseWinner • Bishal Pandit and Sarjit Ray

KrishiShield is a winter crop watch and cooperative resource desk. It connects a regional weather forecast, farmer-submitted field observations and a shared inventory of crop-protection materials. The core engineering challenge is safely reserving finite stock when multiple people use a cooperative's dashboard at the same time.

## Quick start (VS Code / Windows)

1. Extract this project and open the `KrishiShield` folder in VS Code.
2. Install Node.js 20+ (Node.js 22 LTS recommended). Open the terminal inside the extracted folder.
3. Run:

```bash
npm start
```

4. Open **http://localhost:3000** in Chrome or Edge. Do not open `index.html` directly; the application needs its local API.
5. Choose **Demo scenario** to see a reproducible cold-weather example. Click **Live forecast** for a fresh regional weather forecast. If the provider is unavailable, the app explicitly labels the fallback as sample data.

No npm install, MongoDB or API key is needed for local development. On Windows PowerShell, if `npm.ps1` is blocked, use `npm.cmd start` or use the Command Prompt terminal. If port 3000 is busy, on PowerShell use `$env:PORT=3001; npm.cmd start`.

## What is implemented

- Responsive dashboard: forecast, humidity, a temperature watch, local field observations and cooperative stock.
- Regional forecasts from Open-Meteo for three North Bengal towns. Town-center forecast coordinates are approximate, not field measurements.
- Clearly labeled scenario mode; all seeded field reports and requests are marked as samples.
- Crop and region filters, field report form, timestamp-based evidence display and mixed-observation detection. Reports are unverified; a mixed signal does not imply fraud or necessarily contradictory weather.
- Resource requests, priority-then-time ordering, allocation, activity log, and stock updates that reject insufficient stock or duplicate allocations.
- English, Bengali and Hindi core interface labels. Forecast source details, advisory content, crop names and free-text observations remain in English or their original language.
- Data persists across refreshes. Local file storage is used for local development; DynamoDB is used by the AWS handler.
- Shareable, isolated demo workspaces for a two-tab concurrency demonstration. Sharing the link grants editing access to that demonstration workspace.

**Important limits:** The temperature bands (≤5°C elevated, ≤10°C watch) are intentionally illustrative UI rules, not validated crop-specific frost thresholds or agronomic advice. Crop filters focus observations rather than calculate crop injury. A real release needs locally validated, crop-stage-specific advisory rules, expert review and verified field data. This prototype does not send SMS, deliver protective materials, authenticate real farmers, or predict actual crop losses. Do not put personal details into the public demo.

## Architecture

```text
Browser (HTML / CSS / JavaScript)
                |
                v
        Amazon API Gateway      <- same-origin HTTPS frontend and API
                |
                v
          AWS Lambda           <- Node.js API + evidence / allocation rules
           /        \
          v          v
  Open-Meteo API   Amazon DynamoDB
  Regional data    Workspace, stock, requests, activity, version
```

Local mode runs the same router and domain functions in a Node HTTP server. AWS mode uses a Lambda adapter and a DynamoDB storage adapter. The frontend is deliberately served by the same Lambda so deployment needs only one endpoint, rather than separate hosting, CORS configuration and API setup. Amplify and SNS are not used by this version.

### AWS is essential to the system

Allocation is a single atomic update to a **versioned workspace document**. The Lambda reads the current version, updates the pending request and inventory, then conditionally writes the new document. If another Lambda updated it first, the operation retries from the new state; an already allocated request or insufficient inventory is rejected. This prevents the same supplies being allocated twice in the demo.

This one-document model is deliberately scoped to small demo workspaces. A production service would split tenants, inventory items, requests and audit events into separate records and use DynamoDB transactions for allocation across these records.

## Deploy to AWS

**Choose just one method.** The main approach is AWS SAM (API Gateway + Lambda + DynamoDB). If you do not have SAM installed and are short on time, use the AWS Console method, which deploys Lambda + DynamoDB with a Lambda Function URL instead of API Gateway.

- [AWS SAM deployment — steps in `docs/DEPLOY_AWS.md`](docs/DEPLOY_AWS.md)
- [Three-minute demo and submission material](docs/HACKATHON_DEMO.md)

Deployment requires your own AWS account and permissions. Check pricing, budgets, and credits before deployment. AWS usage can incur charges. The included code and templates are ready to deploy, but an AWS account was not available for live cloud validation during development. Never commit AWS credentials.

## Test

```bash
npm test
```

The included automated suite verifies:

- Inventory and allocation state change together; duplicates and insufficient stock fail.
- Input validation and observation persistence.
- Queue ordering.
- Scenario labeling, exclusion of sample reports, stale/mixed observations.
- Live weather response parsing via a mock and provider failure fallback.
- Persistent local route behavior, conflicting writes and workspace isolation.
- DynamoDB conditional-write retry behavior using a simulated SDK client (not a live DynamoDB test).

## Source layout

```text
KrishiShield/
  app/
    public/          Frontend HTML, CSS, and JS
    lib/
      domain.mjs      Validation, priority, inventory and watch rules
      weather.mjs     Weather provider, cache and scenario data
      store.mjs       Local and DynamoDB adapters
    router.mjs        Shared HTTP routes
    server.mjs        Local Node server
    handler.mjs       AWS Lambda entry point
  tests/              Node's built-in test runner
  docs/               Deployment and demo guide
  template.yaml       AWS SAM infrastructure-as-code
  package.json        Local commands
```

## References

- IMD: [official weather and agrometeorological advisories](https://mausam.imd.gov.in/)
- Open-Meteo: [forecast API documentation](https://open-meteo.com/en/docs)
- AWS: [API Gateway, Lambda, DynamoDB tutorial](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-dynamo-db.html)
- AWS: [DynamoDB optimistic locking](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/BestPractices_OptimisticLocking.html)
- AWS: [DynamoDB condition expressions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html)
- AWS: [Lambda Node.js SDK](https://docs.aws.amazon.com/lambda/latest/dg/nodejs-handler.html)

Weather data is supplied by Open-Meteo for evaluation/prototyping. Review the provider's terms before commercial use.
