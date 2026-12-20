<div align="center">

# DaawatDrop

**Real-time surplus food rescue & winter feast portion orchestration built on AWS serverless.**

[![Vercel](https://img.shields.io/badge/Hosted%20on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://daawatdrop.vercel.app)
[![AWS Lambda](https://img.shields.io/badge/AWS-Lambda-FF9900?style=for-the-badge&logo=awslambda&logoColor=white)](https://aws.amazon.com/lambda/)
[![AWS Step Functions](https://img.shields.io/badge/AWS-Step%20Functions-E7157B?style=for-the-badge&logo=amazonwebservices&logoColor=white)](https://aws.amazon.com/step-functions/)
[![Amazon DynamoDB](https://img.shields.io/badge/Amazon-DynamoDB-4053D6?style=for-the-badge&logo=amazondynamodb&logoColor=white)](https://aws.amazon.com/dynamodb/)
[![Amazon SES](https://img.shields.io/badge/Amazon-SES-DD344C?style=for-the-badge&logo=amazonwebservices&logoColor=white)](https://aws.amazon.com/ses/)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![WeMakeDevs Winter Hacks](https://img.shields.io/badge/WeMakeDevs-Winter%20Hacks%202026-0A66C2?style=for-the-badge)](https://www.wemakedevs.org/aws/winter)

_Turning winter wedding and festive food surplus into timely, safe meals for nearby NGOs, without double-claims or spoiled pickups._

</div>

---

## The Problem

During peak winter wedding and festive season across India, large events generate significant surplus food late at night. Coordinating rescues manually breaks down for three reasons:

1. **Unpredictable headcount & temperature shifts** make catering estimates unreliable.
2. **Double-claims & wasted trips:** When a host broadcasts surplus to multiple NGOs over WhatsApp, two teams can rush to the same venue while another batch goes unclaimed.
3. **Strict food-safety windows:** Hot winter food spoils quickly; if the first NGO doesn't confirm within minutes, escalation needs to happen automatically before the food becomes unsafe.

## How DaawatDrop Works

1. **Host Planning & Live Adjustment:** The host enters event details (e.g., `200 guests, 8°C evening`). A deterministic portion calculator applies a `1.1x` cold-evening factor below `12°C` and lets the host adjust guest count and dish weights live.
2. **One-Tap Surplus Trigger (Duplicate-Safe):** When surplus is ready, `POST /surplus` atomically creates the batch and stamps `activeBatchId` on the parent event via a DynamoDB transaction (blocking duplicate active triggers with `409 Conflict`). It then emails active `PRIMARY` NGOs via **Amazon SES** with unique HMAC-signed single-NGO claim links and starts an **AWS Step Functions** rescue workflow.
3. **Atomic NGO Claim (Zero Double-Claims):** NGOs open their unique link (`/claim/{batchId}?ngo=...&sig=...`), which previews the venue, dish breakdown, live countdown, and shortest OSRM driving route. Claims verify the 128-bit HMAC signature and use **DynamoDB Conditional Writes** (`attribute_not_exists(claimedByNgoId)` + `excludedNgoIds` check) so only one NGO wins the lock atomically.
4. **Automated Escalation, Delivery & Cancellation:** **AWS Step Functions** waits for a claim window and invokes `escalateBatch` to alert backup NGOs if unclaimed, expiring after `maxEscalationCount`. From `/host/[eventId]`, hosts can **Confirm Delivery** (`POST /surplus/{batchId}/deliver`) or **Cancel Pickup & Escalate** (`POST /surplus/{batchId}/cancel-and-escalate`), which excludes the released NGO, emails eligible backups/primaries, and restarts escalation.

---

## Architecture

![Architecture Diagram](./docs/architecture.png.png)

The DaawatDrop backend executes the serverless event-driven architecture in AWS (ap-south-1, Mumbai). This is a combination of Next.js frontend and five Node.js 20.x AWS Lambda functions integrated through Amazon API Gateway (HTTP API) and three DynamoDB tables. Upon being triggered by hosts to initiate a surplus dispatch, AWS Step Function sends email notifications with HMAC signed URLs to Primary NGOs using Amazon Simple Email Service (SES), and the notification is escalated to Backup NGOs automatically in case of unclaimed batch after the wait window period. Single-NGO ownership is maintained via DynamoDB conditional write (ConditionExpression).

### AWS Services Used

| Service                              | Purpose                                                                                                                                                       |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vercel**                           | Hosts and deploys the Next.js (`web-app/`) frontend at `https://daawatdrop.vercel.app`                                                                        |
| **Amazon API Gateway (HTTP API v2)** | Throttled HTTP API connecting the web app to serverless Lambda handlers                                                                                       |
| **AWS Lambda**                       | Stateless TypeScript handlers (`nodejs26.x`) for events, NGOs, surplus triggers, atomic claims, delivery, cancellation, and escalation                        |
| **Amazon DynamoDB**                  | Single-table store (`DaawatDropTable` + `GSI1`) with `5 RCU / 5 WCU` each (`10 RCU / 10 WCU` total, Free-Tier friendly), transactions, and conditional writes |
| **AWS Step Functions**               | Orchestrates the stateful rescue lifecycle (`Wait -> Check -> Escalate / Deliver / Expire`)                                                                   |
| **Amazon SES**                       | Dispatches responsive HTML + plain-text pickup alerts containing HMAC-signed single-NGO claim links                                                           |

---

## Repository Structure

```text
DaawatDrop/
├── README.md
├── docs/
│   └── api-contract.md
├── web-app/                         # Next.js (App Router) deployed on Vercel
│   ├── app/                         # (marketing)/, host/, host/[eventId]/, host/events/, host/ngos/, host/batches/, claim/, claim/[batchId]/
│   ├── components/                  # RescueMap, LocationPickerMap, LocationPickerControls, Header, Footer, app-sidebar, status-badge
│   └── lib/                         # Typed API client, geo/OSRM routing helpers, portion math, types
├── orchestrator/                    # AWS SAM backend (Lambda, HTTP API, DDB, SFN, SES)
│   ├── template.yaml                # Infrastructure as Code (Free-Tier friendly)
│   ├── samconfig.toml               # SAM deployment config (ap-south-1)
│   ├── statemachines/
│   │   └── surplus-rescue.asl.json  # Step Functions ASL state machine definition
│   └── src/
│       ├── handlers/                # eventsHandler, ngosHandler, listBatches, triggerSurplus, getBatch, claimSurplus, deliverBatch, cancelAndEscalateBatch, escalateBatch
│       ├── lib/                     # dynamo, email (SES + HMAC), http, portionMath, sfn
│       └── types/
└── scripts/
    └── seed.ts                      # Seeds sample NGOs and events in DynamoDB for demo/testing
```

---

## API Endpoints

| Method               | Endpoint                                 | Description                                                                                                                              |
| :------------------- | :--------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| `POST / GET`         | `/events`                                | Create or list events                                                                                                                    |
| `GET / PUT / DELETE` | `/events/{eventId}`                      | Fetch event (+ `activeBatch` + `suggestedSurplus`), update, or delete                                                                    |
| `PATCH`              | `/events/{eventId}/headcount`            | Update live headcount and winter temperature                                                                                             |
| `POST / GET`         | `/ngos`                                  | Register or list NGOs by `?city=...` (optional `&tier=PRIMARY\|BACKUP`)                                                                  |
| `GET / PUT / DELETE` | `/ngos/{ngoId}`                          | Fetch, update, or delete a partner NGO                                                                                                   |
| `GET`                | `/surplus`                               | List batches by `?city=...&status=AVAILABLE\|ESCALATED\|CLAIMED\|DELIVERED\|EXPIRED`                                                     |
| `POST`               | `/surplus`                               | Create a surplus batch (`409` if event already has an active/delivered batch), email `PRIMARY` NGOs via SES, and start Step Functions    |
| `GET`                | `/surplus/{batchId}`                     | Fetch live batch status, claim lock, and countdown metadata                                                                              |
| `POST`               | `/surplus/{batchId}/claim`               | Atomically claim a batch using a signed claim link (`401` missing `sig`, `403` invalid/excluded/inactive, `409` already claimed/expired) |
| `POST`               | `/surplus/{batchId}/deliver`             | Mark a `CLAIMED` batch and its parent event `DELIVERED` and stop active escalation                                                       |
| `POST`               | `/surplus/{batchId}/cancel-and-escalate` | Release a `CLAIMED` pickup, exclude the released NGO, email next eligible backup/primary NGOs, and restart escalation                    |

---

## Local Setup & Deployment

### Prerequisites

- Node.js 20+
- AWS CLI configured (region: `ap-south-1`)
- AWS SAM CLI (for deploying `orchestrator/`)
- Verified sender (and sandbox recipient) emails in Amazon SES (`ap-south-1`)

### 1. Deploy the Backend (`orchestrator/`)

```bash
cd orchestrator
npm install
npm run build
sam build
sam deploy --parameter-overrides \
  StageName=dev \
  SesSenderEmail=your-verified-sender@example.com \
  FrontendBaseUrl=https://daawatdrop.vercel.app \
  ClaimLinkSecret=<generate-a-strong-random-32-plus-char-secret>
```

> Notes:
>
> - `template.yaml` configures `DaawatDropTable` at `5 RCU / 5 WCU` and `GSI1` at `5 RCU / 5 WCU` (`10 RCU / 10 WCU` total within the Always Free Tier).
> - `ClaimLinkSecret` has no default in `template.yaml` and must be at least 24 characters in AWS Lambda. Local non-Lambda dev still falls back to `http://localhost:3000` for `FRONTEND_BASE_URL`.

### 2. Run the Frontend (`web-app/`)

```bash
cd web-app
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_BASE_URL to your deployed API Gateway endpoint
# Optional: set NEXT_PUBLIC_CARTO_API_KEY for CartoDB Voyager tiles (falls back to OpenStreetMap)
npm run dev
```

For **Vercel**, connect this repository, set the **Root Directory** to `web-app`, and configure `NEXT_PUBLIC_API_BASE_URL` (and optional `NEXT_PUBLIC_CARTO_API_KEY`).

---

## Engineering Decisions & Trade-offs

- **Deterministic Portion Math over LLM Guessing:** Food quantity estimates use an explicit formula (headcount turnout x `1.1x` cold-evening factor below `12°C` x `0.35 kg/meal`) so hosts see transparent calculations.
- **DynamoDB Transactions & Conditional Writes:** Prevents duplicate active surplus triggers per event and race conditions when multiple NGOs tap "Claim" simultaneously, without an external lock cluster.
- **Step Functions over Ad-Hoc Cron Jobs:** Centralizes escalation timeouts, retry limits (`maxEscalationCount`), and spoilage expiry into one auditable state machine.
- **Amazon SES with HMAC-Signed Links:** Sends tailored HTML/plain-text alerts containing per-NGO 128-bit HMAC claim links verified with `crypto.timingSafeEqual`.

---

## AI Tools Disclosure

Per the **WeMakeDevs Winter Hacks** rules, AI coding assistants were used during development for architecture brainstorming, boilerplate scaffolding, UI polish, and security auditing.

---

## Demo & Links

- **Live App:** https://daawatdrop.vercel.app
- **Demo Video (YouTube, under 3 min):** `[Add your YouTube link]`
- **AWS Builder Center Post:** `[Add link if published]`
