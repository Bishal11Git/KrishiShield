# Winter Hacks submission checklist

## Title

KrishiShield — Winter Crop Watch & Cooperative Resource Coordination

## One-line description

An AWS-powered winter crop watch that combines regional forecasts, time-stamped field observations and conflict-safe allocation of shared agricultural protection materials.

## Problem

Cold conditions can put winter crops and seedlings under stress. Small farmers may receive regional warnings without having verified field readings or a practical way to coordinate limited protection supplies. Our motivation comes from growing up in farming families in rural West Bengal.

## Proposed solution

KrishiShield gives a cooperative a shared view of weather, field reports and assistance requests. Farmers can submit observations and request resources. The cooperative reviews the prioritized queue and allocates stock using a versioned inventory update. Weather uncertainty and example data are visibly labeled. The current watch bands are an illustrative prototype, not real crop-damage thresholds.

## Three-minute recording outline

**0:00–0:25 — Bishal:** Introduce your team and describe the problem using your own experiences. Explain that KrishiShield turns a winter warning into a coordination workflow.

**0:25–1:05 — Bishal:** Open the deployed website. Show actual forecast if the provider is available, then select Demo scenario. Point out its explicit sample label and the forecast low, timestamp/source, crop/region filters, and the evidence panel. Use the field report form to create an observation; show it in Field reports.

**1:05–2:10 — Sarjit:** Navigate to Resource desk. Explain the resource stock and prioritized pending queue. Copy the demo link, open a second tab, and try allocating the same request twice. Show that stock is deducted once; on the stale tab the backend rejects the duplicate (or shows already allocated after refresh). This is the technical highlight.

**2:10–2:45 — Sarjit:** Switch to AWS console and explain the architecture you actually deployed. Show the DynamoDB item with its version, Lambda handler and API Gateway endpoint (or Function URL if you used the console fallback). Explain the conditional write. Avoid exposing credentials, account details or access keys. If you only ran locally, describe it honestly as local mode and show the AWS open-source tooling you actually ran, without claiming a live AWS deployment.

**2:45–2:59 — Bishal:** Close with the future vision: validated crop-stage advisories, real farmer authentication, local language access and piloting with farming cooperatives. Do not claim that the system already prevents crop loss or has been piloted.

## Before submission

- [ ] Run `npm test` and check the working local application.
- [ ] Complete a real AWS deployment or genuinely run an eligible AWS open-source tool per the competition rules.
- [ ] Record a working end-to-end flow and show AWS integration truthfully.
- [ ] Use a public GitHub repository containing source code, README and infrastructure template (no keys, passwords, local data or account details).
- [ ] Test the deployed URL in a private browser window.
- [ ] Submit the project write-up, repo link, and demo video under three minutes.
- [ ] Finish the mandatory AWS Builder Center student verification.
- [ ] Review competition rules, including any requirements for original work and AI-assisted development; credit AI assistance if required and be prepared to explain the code yourself.

### GitHub commands (from extracted project root)

Create your own empty repository on GitHub first, then:

```bash
git init
git add .
git commit -m "Build KrishiShield winter crop coordination prototype"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

## Interview preparation: explain the core engineering decisions

- Why Lambda? Same server-side functions run on AWS without managing a VM.
- Why DynamoDB? A persistent workspace state shared across Lambda instances; a version condition prevents stale writes from overwriting inventory.
- Why not simply read stock and decrement? Concurrent requests could both read the same value. The conditional write prevents lost updates and retries safely.
- What happens when weather is offline? The app uses deliberately labeled sample weather, never falsely presents it as actual forecasts.
- What is the difference between a regional forecast and field data? Regional forecast approximates conditions; farmer reports are local but unverified observations.
- What is the production plan? Crop-specific verified advice, identity-based authorization, scoped tenant access, DynamoDB transactions across records, audit logs and data protection.
