<div align="center">

# DaawatDrop

**Real-time surplus food rescue & winter feast portion orchestration built on AWS serverless.**

[![AWS Amplify](https://img.shields.io/badge/Hosted%20on-AWS%20Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white)](https://aws.amazon.com/amplify/)
[![AWS Lambda](https://img.shields.io/badge/AWS-Lambda-FF9900?style=for-the-badge&logo=awslambda&logoColor=white)](https://aws.amazon.com/lambda/)
[![AWS Step Functions](https://img.shields.io/badge/AWS-Step%20Functions-E7157B?style=for-the-badge&logo=amazonwebservices&logoColor=white)](https://aws.amazon.com/step-functions/)
[![Amazon DynamoDB](https://img.shields.io/badge/Amazon-DynamoDB-4053D6?style=for-the-badge&logo=amazondynamodb&logoColor=white)](https://aws.amazon.com/dynamodb/)
[![Amazon SNS](https://img.shields.io/badge/Amazon-SNS-FF4F8B?style=for-the-badge&logo=amazonwebservices&logoColor=white)](https://aws.amazon.com/sns/)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![WeMakeDevs Winter Hacks](https://img.shields.io/badge/WeMakeDevs-Winter%20Hacks%202026-0A66C2?style=for-the-badge)](https://www.wemakedevs.org/aws/winter)

_Turning winter wedding and festive food surplus into timely, safe meals for nearby NGOs—without double-claims or spoiled pickups._

</div>

---

## The Problem

During peak winter wedding and festive season across India, large events generate significant surplus food late at night. Coordinating rescues manually breaks down for three reasons:

1. **Unpredictable headcount & temperature shifts** make catering estimates unreliable.
2. **Double-claims & wasted trips:** When a host broadcasts surplus to multiple NGOs over WhatsApp, two teams can rush to the same venue while another batch goes unclaimed.
3. **Strict food-safety windows:** Hot winter food spoils quickly; if the first NGO doesn't confirm within minutes, escalation needs to happen automatically before the food becomes unsafe.

## How DaawatDrop Works

1. **Host Planning & Live Adjustment:** The host enters event details (e.g., `200 guests, 8°C evening`). A deterministic portion calculator adjusts serving estimates for cold-weather consumption and lets the host update headcount live.
2. **One-Tap Surplus Trigger:** When surplus is ready, the host triggers a rescue batch (`POST /surplus`). This writes the batch to **DynamoDB**, starts an **AWS Step Functions** rescue workflow, and dispatches alerts via **Amazon SNS**.
3. **Atomic NGO Claim (Zero Double-Claims):** Nearby NGOs open a mobile-friendly claim link (`/claim/{batchId}`). Claims use **DynamoDB Conditional Writes** (`attribute_not_exists(claimedBy)`) so only one NGO wins the lock atomically; any concurrent click receives a clean `409 Conflict` with waitlist status.
4. **Automated Escalation & Expiry:** **AWS Step Functions** waits for a claim window. If unclaimed, it automatically invokes `escalateBatch` to notify backup NGOs—and if the food-safety window expires, it transitions the batch to `EXPIRED` to prevent unsafe distribution.

---

## Architecture


![Architecture Diagram](./docs/architecture.png.png)

The DaawatDrop backend executes the serverless event-driven architecture in AWS (ap-south-1, Mumbai). This is a combination of Next.js frontend and five Node.js 20.x AWS Lambda functions integrated through Amazon API Gateway (HTTP API) and three DynamoDB tables. Upon being triggered by hosts to initiate a surplus dispatch, AWS Step Function sends email notifications with HMAC signed URLs to Primary NGOs using Amazon Simple Email Service (SES), and the notification is escalated to Backup NGOs automatically in case of unclaimed batch after the wait window period. Single-NGO ownership is maintained via DynamoDB conditional write (ConditionExpression).

### AWS Services Used

| Service                | Purpose                                                                                           |
| :--------------------- | :------------------------------------------------------------------------------------------------ |
| **AWS Amplify**        | Hosts and deploys the Next.js (`web-app/`) frontend with CI/CD                                    |
| **Amazon API Gateway** | REST HTTP API connecting the web app to serverless handlers                                       |
| **AWS Lambda**         | Stateless TypeScript handlers for events, surplus triggers, atomic claims, and escalations        |
| **Amazon DynamoDB**    | Stores events, surplus batches, and NGO records; uses conditional writes to prevent double-claims |
| **AWS Step Functions** | Orchestrates the stateful rescue lifecycle (`Notify → Wait → Check → Escalate / Expire`)          |
| **Amazon SNS**         | Dispatches surplus pickup notifications and escalation alerts to NGOs                             |

---

## Repository Structure

```text
daawat-drop/
├── README.md
├── docs/
│   ├── architecture.png            # System architecture diagram
│   └── api-contract.md             # REST request/response specifications
├── web-app/                        # Next.js (App Router) deployed on AWS Amplify
│   └── src/
│       ├── app/                    # /, /host/[eventId], /claim/[batchId]
│       ├── components/             # PortionCalculator, SurplusModal, ExpiryCountdown
│       ├── lib/                    # Typed API client & deterministic portion math
│       └── types/
├── orchestrator/                   # AWS SAM backend (Lambda, API GW, DDB, SFN, SNS)
│   ├── template.yaml               # Infrastructure as Code (Free-Tier friendly)
│   ├── statemachines/
│   │   └── surplus-rescue.asl.json # Step Functions ASL state machine definition
│   └── src/
│       ├── handlers/               # createEvent, updateHeadcount, triggerSurplus, claimSurplus, getBatch, escalateBatch
│       ├── lib/                    # DynamoDB, SNS, and Step Functions SDK v3 clients
│       └── types/
└── scripts/
    └── seed-ngos.ts                # Seeds sample NGOs in DynamoDB for testing/demo
```

---

## API Endpoints

| Method  | Endpoint                      | Description                                                                            |
| :------ | :---------------------------- | :------------------------------------------------------------------------------------- |
| `POST`  | `/events`                     | Create a new winter event/feast with guest count and temperature                       |
| `PATCH` | `/events/{eventId}/headcount` | Update live headcount and recalculate serving buffer                                   |
| `POST`  | `/surplus`                    | Create a surplus batch, start the Step Functions workflow, and fire SNS alert          |
| `GET`   | `/surplus/{batchId}`          | Fetch live batch status, claim lock, and expiry countdown                              |
| `POST`  | `/surplus/{batchId}/claim`    | Atomically claim a batch using a DynamoDB conditional write (`409` if already claimed) |

---

## Local Setup & Deployment

### Prerequisites

- Node.js 20+
- AWS CLI configured (recommended region: `ap-south-1`)
- AWS SAM CLI (for deploying `orchestrator/`)

### 1. Deploy the Backend (`orchestrator/`)

```bash
cd orchestrator
npm install
npm run build
sam build
sam deploy --guided
```

> Note: `template.yaml` configures DynamoDB within the Free-Tier Provisioned allowance (`25 RCU / 25 WCU`).

### 2. Run the Frontend (`web-app/`)

```bash
cd web-app
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_BASE_URL to your deployed API Gateway endpoint
npm run dev
```

For **AWS Amplify Hosting**, connect this repository and set the **App root directory** to `web-app`.

---

## Engineering Decisions & Trade-offs

- **Deterministic Portion Math over LLM Guessing:** Food quantity calculations use an explicit formula (guest count × meal type × outdoor temperature multiplier) so hosts see transparent assumptions instead of hallucinated weights.
- **DynamoDB Conditional Writes over Polling/Locks:** Prevents race conditions when multiple NGOs tap "Claim Pickup" simultaneously without needing an external Redis cluster.
- **Step Functions over Ad-Hoc Cron Jobs:** Centralizes the rescue timeout, escalation, and spoilage expiry into one auditable state machine with visual execution logs.
- **SNS Email-First for Sandbox Reliability:** New AWS accounts operate in the SNS SMS sandbox; email subscriptions provide reliable live notifications during testing alongside optional verified phone numbers.

---

## AI Tools Disclosure

Per the **WeMakeDevs Winter Hacks** rules, the following AI tools were used during development:

- **Gemini** — Brainstorming architecture, refining repo structure, and drafting documentation.
- _(Add any other AI coding assistants you used, e.g., Cursor / GitHub Copilot / Claude, before submitting.)_

---

## Demo & Links

- **Live App:** `[Add your AWS Amplify URL]`
- **Demo Video (YouTube, under 3 min):** `[Add your YouTube link]`
- **AWS Builder Center Post:** `[Add link if published]`
