<div align="center">

# DaawatDrop

**Real-time surplus food rescue and portion planning built on AWS serverless.**

[![Live App](https://img.shields.io/badge/Live%20App-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://daawatdrop.vercel.app)
[![Demo Video](https://img.shields.io/badge/Demo-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/dDsiozPpnHY)
[![AWS Builder Center](https://img.shields.io/badge/Article-AWS%20Builder%20Center-232F3E?style=for-the-badge&logo=amazonaws&logoColor=white)](https://builder.aws.com/content/3NhO0thQDFLWfovdDIcqxpUNy5Y/daawatdrop-building-a-serverless-surplus-food-rescue-engine-with-atomic-claim-locks-on-aws)
[![WeMakeDevs Winter Hacks](https://img.shields.io/badge/WeMakeDevs-Winter%20Hacks%202026-0A66C2?style=for-the-badge)](https://www.wemakedevs.org/aws/winter)

_Turning leftover food from winter weddings and large gatherings into timely, safe meals for local NGOs without double-claims or spoiled pickups._

</div>

---

## Demo & Links

- **Live App:** https://daawatdrop.vercel.app
- **Demo Video (YouTube):** https://youtu.be/dDsiozPpnHY
- **AWS Builder Center Article:** [DaawatDrop: Building a Serverless Surplus Food Rescue Engine with Atomic Claim Locks on AWS | AWS Builder Center](https://builder.aws.com/content/3NhO0thQDFLWfovdDIcqxpUNy5Y/daawatdrop-building-a-serverless-surplus-food-rescue-engine-with-atomic-claim-locks-on-aws)
- **API Contract:** [docs/api-contract.md](./docs/api-contract.md)

---

## The Problem

Peak winter wedding season across India creates large amounts of fresh surplus food late at night. Manual rescue coordination fails for three reasons:

1. **Unpredictable turnout and weather:** Cold evenings reduce attendance and shorten dinners, leaving untouched trays behind.
2. **Short food-safety windows:** Cooked food stays safe to share for only a couple of hours. Delayed phone calls lead to wasted food.
3. **Double-claims and wasted trips:** Broadcasting leftovers in group chats causes two NGO teams to rush to the same venue while other batches go unclaimed.

## The Solution

1. **Deterministic Portion Planning:** Hosts enter expected guests, actual turnout, outdoor temperature, and planned dish weights. Below `12°C`, a `1.1x` cold-evening consumption factor adjusts estimates automatically.
2. **Duplicate-Safe Surplus Trigger:** One click triggers `POST /surplus`, which atomically creates the batch and stamps `activeBatchId` on the parent event using a DynamoDB transaction. Duplicate triggers return `409 Conflict`.
3. **Signed Single-NGO Email Alerts:** Active `PRIMARY` NGOs in the city receive responsive HTML and plain-text **Amazon SES** alerts containing a 128-bit HMAC-signed claim link (`/claim/{batchId}?ngo=...&sig=...`).
4. **Atomic Claim Lock & Route Guidance:** Claiming verifies the HMAC signature (`crypto.timingSafeEqual`) and writes via a DynamoDB conditional expression (`attribute_not_exists(claimedByNgoId)` + `excludedNgoIds` check). The Claim Portal shows live countdowns, an interactive map, shortest-path OSRM driving routes, browser GPS / click-to-pin origin picking, and Google Maps directions.
5. **Automated Escalation, Delivery & Cancellation:** **AWS Step Functions** waits for a claim window and invokes `escalateBatch` to alert backup NGOs if unclaimed, expiring after `maxEscalationCount`. Hosts can **Confirm Delivery** or **Cancel Pickup & Escalate** (excluding the released NGO, emailing eligible backups/primaries, and restarting escalation).

## Impact

- Eliminates double-claimed trips with database-enforced atomic locks.
- Replaces manual phone chains with automated, time-bounded primary-to-backup NGO escalation.
- Gives volunteer teams road distance, ETA, dish breakdowns, and pickup deadlines in one link before leaving their kitchen.
- Tracks live metrics across Jabalpur: total surplus weight, estimated servings (`0.35 kg/meal`), open pickups, and verified NGO reach.

---

## Architecture

```text
Next.js App Router (Vercel: https://daawatdrop.vercel.app)
  |
  |-- Host Console (/host, /host/[eventId]) --> HTTP API Gateway v2 --> AWS Lambda (nodejs26.x)
  |                                                                       |
  +-- NGO Claim Portal (/claim/[batchId])                                 |-- Amazon DynamoDB (Single Table + GSI1)
                                                                          |-- AWS Step Functions (Wait -> Check -> Escalate / Deliver / Expire)
                                                                          +-- Amazon SES (HMAC-Signed HTML & Text Alerts)
```

| Service | Role |
| :--- | :--- |
| **Vercel** | Hosts the Next.js (`web-app/`) frontend |
| **Amazon API Gateway (HTTP API v2)** | Throttled API (`50 burst / 25 rps`) with restricted CORS |
| **AWS Lambda (`nodejs26.x`)** | Serverless TypeScript handlers for CRUD, surplus triggers, atomic claims, delivery, cancellation, and escalation |
| **Amazon DynamoDB** | Single table (`DaawatDropTable` + `GSI1`, `5 RCU / 5 WCU` each) for events, NGOs, batches, transactions, and atomic locks |
| **AWS Step Functions** | Manages wait windows, automatic escalation retries, delivery termination, and expiry |
| **Amazon SES** | Sends HTML and plain-text alerts scoped by `ses:FromAddress` IAM condition |

---

## Engineering Decisions & Trade-offs

- **Deterministic math over LLM guessing:** Explicit headcount, temperature (`1.1x` below `12°C`), and `0.35 kg/meal` formulas keep quantities predictable and transparent.
- **DynamoDB conditional writes & transactions:** Prevents duplicate active batches per event and double-claims across concurrent clicks without operating Redis.
- **Step Functions for lifecycle timers:** Replaces fragile cron jobs with an auditable state machine supporting dynamic wait windows (`30s` demo, `900s` production).
- **128-bit HMAC claim links + `excludedNgoIds`:** Blocks forged or unsigned claims (`401` / `403`) and prevents released NGOs from reclaiming with an old email link.
- **Zero-key OSRM routing + graceful fallback:** Computes real driving distance/ETA and falls back cleanly to straight-line Haversine distance on timeout.
- **Least-privilege SES IAM for sandbox compatibility:** Conditions `ses:SendEmail` on `ses:FromAddress` so AWS Sandbox recipient identity checks succeed without opening unrestricted sending.

---

## API Overview

Full request/response schemas and validation bounds live in [docs/api-contract.md](./docs/api-contract.md).

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST / GET` | `/events` | Create or list events |
| `GET / PUT / DELETE` | `/events/{eventId}` | Read event (+ `activeBatch` + `suggestedSurplus`), update, or delete |
| `PATCH` | `/events/{eventId}/headcount` | Update guest turnout and temperature |
| `POST / GET` | `/ngos` | Register or list NGOs by `?city=...` (optional `&tier=`) |
| `GET / PUT / DELETE` | `/ngos/{ngoId}` | Read, update, or delete an NGO |
| `GET` | `/surplus` | List batches by `?city=...&status=...` |
| `POST` | `/surplus` | Create batch, email `PRIMARY` NGOs, start workflow (`409` if active/delivered) |
| `GET` | `/surplus/{batchId}` | Fetch batch status and details |
| `POST` | `/surplus/{batchId}/claim` | Atomically claim using signed `sig` (`401` / `403` / `409`) |
| `POST` | `/surplus/{batchId}/deliver` | Mark `CLAIMED` batch and parent event `DELIVERED` |
| `POST` | `/surplus/{batchId}/cancel-and-escalate` | Release claim, exclude NGO, notify next eligible NGOs, restart timer |

---

## Repository Structure

```text
DaawatDrop/
|-- README.md
|-- docs/
|   +-- api-contract.md          # Complete REST API contract
|-- web-app/                     # Next.js App Router frontend (Vercel)
|   |-- app/                     # (marketing)/, host/**, claim/**
|   |-- components/              # RescueMap, LocationPickerMap, Header, Footer, app-sidebar, status-badge
|   +-- lib/                     # api, geo, routing, portion-math, types
|-- orchestrator/                # AWS SAM backend (ap-south-1)
|   |-- template.yaml            # API GW, DynamoDB, Step Functions, Lambdas, SES IAM
|   |-- samconfig.toml           # SAM deploy configuration
|   |-- statemachines/
|   |   +-- surplus-rescue.asl.json
|   +-- src/
|       |-- handlers/            # eventsHandler, ngosHandler, listBatches, triggerSurplus, getBatch, claimSurplus, deliverBatch, cancelAndEscalateBatch, escalateBatch
|       |-- lib/                 # dynamo, email, http, portionMath, sfn
|       +-- types/
+-- scripts/
    +-- seed.ts                  # Sample DynamoDB seed script (Jabalpur)
```

---

## Local Setup & Deployment

### 1. Backend (`orchestrator/`)

```powershell
cd orchestrator
npm install
npm run build
sam build
sam deploy --parameter-overrides `
  StageName=dev `
  SesSenderEmail=<your-verified-ses-email> `
  FrontendBaseUrl=https://daawatdrop.vercel.app `
  ClaimLinkSecret=<random-secret-24-plus-chars>
```

> Local non-Lambda runs fall back to `http://localhost:3000` for `FRONTEND_BASE_URL`. Generate a strong secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### 2. Frontend (`web-app/`)

```powershell
cd web-app
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_BASE_URL to your deployed HTTP API endpoint
# Optional: set NEXT_PUBLIC_CARTO_API_KEY for CartoDB Voyager map tiles (falls back to OpenStreetMap)
npm run dev
```

---

## AI Tools Disclosure

Per the **WeMakeDevs Winter Hacks** rules, AI coding assistants were used during development for scaffolding and UI polish.
