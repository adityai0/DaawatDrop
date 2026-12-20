# DaawatDrop API Contract

HTTP API Gateway v2 REST contract for the `orchestrator/` serverless backend (`ap-south-1`).

- **Base URL:** `https://<api-id>.execute-api.ap-south-1.amazonaws.com/<stage>` (e.g. `dev`)
- **Content-Type:** `application/json`
- **CORS Allowed Origins:** `https://daawatdrop.vercel.app`, `http://localhost:3000`
- **Stage Throttling:** `50` burst / `25` requests per second (`DefaultRouteSettings`)
- **Error Shape:** `{ "error": string }` (some lifecycle conflict responses also include `message`, `activeBatchId`, or `status`)

---

## Shared Models

### `GeoPoint`
```json
{ "lat": 23.1686, "lng": 79.9339 }
```
Validation: finite numbers, `lat` in `[-90, 90]`, `lng` in `[-180, 180]`.

### `PlannedFoodItem` / `SurplusItem`
```json
{ "name": "Dal Makhani", "preparedKg": 40, "isVeg": true }
{ "name": "Dal Makhani", "surplusKg": 12.5, "isVeg": true }
```
Validation: max `50` items per array, `name` 1 to 120 chars, weights `0` to `50000`, `isVeg` boolean.

### Status Enums
- **`EventStatus`:** `ACTIVE` | `SURPLUS_ACTIVE` | `DELIVERED`
- **`SurplusBatchStatus`:** `AVAILABLE` | `ESCALATED` | `CLAIMED` | `DELIVERED` | `EXPIRED`
- **`NgoTier`:** `PRIMARY` | `BACKUP`

### `SuggestedSurplus`
Calculated deterministically:
- `tempFactor = tempC !== undefined && tempC < 12 ? 1.1 : 1.0`
- `consumedRatio = Math.min(1, ((actualHeadcount ?? expectedHeadcount) * tempFactor) / expectedHeadcount)`
- `surplusKg = Math.max(0, Number((preparedKg * (1 - consumedRatio)).toFixed(1)))`
- `estimatedServings = Math.floor(totalKg / 0.35)`

```json
{
  "items": [{ "name": "Dal Makhani", "surplusKg": 12.5, "isVeg": true }],
  "totalKg": 12.5,
  "estimatedServings": 35
}
```

### `Event`
```json
{
  "eventId": "evt-uuid",
  "name": "Sharma Winter Reception",
  "venue": "Spandan Lawns, Tilwara Road",
  "city": "Jabalpur",
  "location": { "lat": 23.1332, "lng": 79.8825 },
  "expectedHeadcount": 350,
  "actualHeadcount": 260,
  "tempC": 9,
  "plannedItems": [{ "name": "Dal Makhani", "preparedKg": 45, "isVeg": true }],
  "activeBatchId": "batch-uuid",
  "status": "SURPLUS_ACTIVE",
  "createdAt": "2026-12-20T12:00:00.000Z",
  "updatedAt": "2026-12-20T12:30:00.000Z"
}
```

### `NGO`
```json
{
  "ngoId": "ngo-uuid",
  "name": "Narmada Annadaan Trust",
  "city": "Jabalpur",
  "tier": "PRIMARY",
  "location": { "lat": 23.1686, "lng": 79.9339 },
  "contactPhone": "+91-98260-11221",
  "contactEmail": "alerts@example.org",
  "isActive": true
}
```

### `SurplusBatch`
```json
{
  "batchId": "batch-uuid",
  "eventId": "evt-uuid",
  "venue": "Spandan Lawns, Tilwara Road",
  "city": "Jabalpur",
  "location": { "lat": 23.1332, "lng": 79.8825 },
  "items": [{ "name": "Dal Makhani", "surplusKg": 12.5, "isVeg": true }],
  "totalKg": 12.5,
  "estimatedServings": 35,
  "pickupWindowEnd": "2026-12-20T14:30:00.000Z",
  "expiresAt": 1797777000,
  "status": "AVAILABLE",
  "escalationCount": 0,
  "claimedByNgoId": "ngo-uuid",
  "claimedByNgoName": "Narmada Annadaan Trust",
  "claimedAt": "2026-12-20T12:35:00.000Z",
  "deliveredAt": "2026-12-20T13:10:00.000Z",
  "excludedNgoIds": ["ngo-cancelled-uuid"],
  "cancellationHistory": [
    {
      "ngoId": "ngo-cancelled-uuid",
      "ngoName": "Previous NGO",
      "cancelledAt": "2026-12-20T12:50:00.000Z",
      "reason": "Volunteer delayed"
    }
  ],
  "notifiedNgoIds": ["ngo-uuid"],
  "escalatedNgoIds": ["ngo-backup-uuid"],
  "executionArn": "arn:aws:states:ap-south-1:...:execution:...",
  "createdAt": "2026-12-20T12:30:00.000Z",
  "updatedAt": "2026-12-20T12:35:00.000Z"
}
```

---

## Events Endpoints

### `POST /events`
Creates a new event and returns initial surplus estimates.

- **Body:**
  - `name` (string, required, max 160)
  - `venue` (string, required, max 200)
  - `city` (string, required, max 100)
  - `location` (`GeoPoint`, required)
  - `expectedHeadcount` (number, required, `1..100000`)
  - `actualHeadcount` (number, optional, `0..100000`)
  - `tempC` (number, optional, `-40..60`)
  - `plannedItems` (`PlannedFoodItem[]`, required, 1..50 items)
- **201 Created:** `{ "event": Event, "suggestedSurplus": SuggestedSurplus }`
- **400 Bad Request:** Validation error.

### `GET /events`
Lists all events from `GSI1` (`EVENT#ALL`).

- **200 OK:** `{ "events": Event[], "count": number }`

### `GET /events/{eventId}`
Fetches a single event, its recalculated surplus suggestion, and its hydrated `activeBatch` (when `event.activeBatchId` is set).

- **200 OK:** `{ "event": Event, "suggestedSurplus": SuggestedSurplus, "activeBatch": SurplusBatch | null }`
- **404 Not Found:** Event does not exist.

### `PUT /events/{eventId}`
Updates any subset of mutable event fields (`name`, `venue`, `city`, `location`, `expectedHeadcount`, `actualHeadcount`, `tempC`, `plannedItems`).

- **200 OK:** `{ "event": Event, "suggestedSurplus": SuggestedSurplus }`
- **400 / 404**

### `PATCH /events/{eventId}/headcount`
Quick update for live guest turnout and optional temperature.

- **Body:** `{ "actualHeadcount": number (0..100000), "tempC"?: number (-40..60) }`
- **200 OK:** `{ "event": Event, "suggestedSurplus": SuggestedSurplus }`
- **400 / 404**

### `DELETE /events/{eventId}`
Deletes an event record by `eventId`.

- **200 OK:** `{ "deleted": true, "eventId": string }`

---

## NGOs Endpoints

### `POST /ngos`
Registers a partner NGO.

- **Body:**
  - `name` (string, required, max 160)
  - `city` (string, required, max 100)
  - `tier` (`PRIMARY` | `BACKUP`, required)
  - `location` (`GeoPoint`, required)
  - `contactPhone` (string, required, max 32)
  - `contactEmail` (string, optional, valid email, max 254)
  - `isActive` (boolean, optional, default `true`)
- **201 Created:** `{ "ngo": NGO }`
- **400 Bad Request**

### `GET /ngos?city=<city>&tier=<PRIMARY|BACKUP>`
Lists NGOs in a city (optionally filtered by tier) via `GSI1`.

- **Query:** `city` (required), `tier` (optional: `PRIMARY` or `BACKUP`)
- **200 OK:** `{ "ngos": NGO[] }`
- **400 Bad Request:** Missing `city` or invalid `tier`.

### `GET /ngos/{ngoId}`
- **200 OK:** `{ "ngo": NGO }`
- **404 Not Found**

### `PUT /ngos/{ngoId}`
Updates mutable NGO fields (`name`, `city`, `tier`, `location`, `contactPhone`, `contactEmail` or `null` to remove, `isActive`) and keeps `GSI1PK`/`GSI1SK` in sync when `city` or `tier` changes.

- **200 OK:** `{ "ngo": NGO }`
- **400 / 404**

### `DELETE /ngos/{ngoId}`
- **200 OK:** `{ "deleted": true, "ngoId": string }`

---

## Surplus Lifecycle Endpoints

### `GET /surplus?city=<city>&status=<status>`
Queries batches via `GSI1` (`CITY#<city>#<status>`).

- **Query:** `city` (optional, default `Jabalpur`), `status` (optional, default `AVAILABLE`; allowed: `AVAILABLE`, `ESCALATED`, `CLAIMED`, `DELIVERED`, `EXPIRED`)
- **200 OK:** `{ "batches": SurplusBatch[], "count": number, "city": string, "status": string }`
- **400 Bad Request:** Invalid `status`.

### `POST /surplus`
Atomically creates a surplus batch and stamps `activeBatchId` + `status: "SURPLUS_ACTIVE"` on the parent event using a DynamoDB transaction. Sends Amazon SES alerts with 128-bit HMAC-signed claim links to active `PRIMARY` NGOs in the event city, then starts Step Functions (`maxEscalationCount: 2`).

- **Body:**
  - `eventId` (string, required)
  - `items` (`SurplusItem[]`, optional, 1..50 items; defaults to formula suggestion)
  - `pickupWindowEnd` (ISO 8601 string, optional; defaults to now + 2 hours)
  - `waitSeconds` (integer, optional, `1..86400`; defaults to `RESCUE_WAIT_SECONDS` or `30`)
- **201 Created:** `{ "batch": SurplusBatch, "notifiedCount": number, "notifiedNgoIds": string[] }`
- **400 Bad Request:** Invalid input or `totalKg <= 0`.
- **404 Not Found:** Parent event not found.
- **409 Conflict:** Event already has an `AVAILABLE`, `ESCALATED`, `CLAIMED`, or `DELIVERED` batch (returns `{ message, error, activeBatchId, status }`).

### `GET /surplus/{batchId}`
- **200 OK:** `{ "batch": SurplusBatch }`
- **404 Not Found**

### `POST /surplus/{batchId}/claim`
Atomically locks and claims an `AVAILABLE` or `ESCALATED` batch. Verifies the 32-hex-char (128-bit) HMAC signature with `crypto.timingSafeEqual`, checks that the NGO exists and is active, rejects NGOs in `excludedNgoIds`, and stores the authoritative NGO name from DynamoDB (ignoring client-supplied `ngoName`).

- **Body:**
  - `ngoId` (string, required, max 120)
  - `sig` (string, required; HMAC-SHA256 hex token from email link)
  - `pickupEtaMinutes` (number, optional)
- **200 OK:** `{ "batch": SurplusBatch }`
- **400 Bad Request:** Missing/invalid `batchId` or `ngoId`.
- **401 Unauthorized:** Missing `sig`.
- **403 Forbidden:** Invalid/tampered `sig`, inactive NGO, or NGO in `excludedNgoIds`.
- **404 Not Found:** Batch or NGO not found.
- **409 Conflict:** Batch already claimed, expired, delivered, or no longer available.

### `POST /surplus/{batchId}/deliver`
Transitions a `CLAIMED` batch and its parent event to `DELIVERED`, keeps `activeBatchId` pointing to the completed receipt, and best-effort stops the active Step Functions execution.

- **200 OK:** `{ "batch": SurplusBatch }`
- **404 Not Found:** Batch not found.
- **409 Conflict:** Batch is not currently `CLAIMED`.

### `POST /surplus/{batchId}/cancel-and-escalate`
Releases a `CLAIMED` batch back to `ESCALATED`, increments `escalationCount`, adds the released NGO to `excludedNgoIds` and `cancellationHistory`, removes `claimedByNgoId` / `claimedByNgoName` / `claimedAt`, stops the old Step Functions execution, sends SES escalation emails (preferring un-notified eligible `BACKUP` NGOs, then falling back to remaining non-excluded `PRIMARY` NGOs), and starts a new execution with `maxEscalationCount = newEscalationCount + 2`.

- **Body (optional):**
  - `reason` (string, optional, max 240 chars)
  - `waitSeconds` (integer, optional, `1..86400`; defaults to `RESCUE_WAIT_SECONDS` or `30`)
- **200 OK:** `{ "batch": SurplusBatch, "notifiedCount": number, "notifiedNgoIds": string[], "excludedNgoIds": string[] }`
- **404 Not Found:** Batch not found.
- **409 Conflict:** Batch is not currently `CLAIMED`.

---

## Internal Step Functions Task

### `EscalateBatchFunction` (no HTTP route)
Invoked by `SurplusRescueStateMachine` after `WaitForClaim` if the batch is still unclaimed.

- Guards `#status <> CLAIMED AND #status <> DELIVERED AND #status <> EXPIRED`.
- Skips NGOs in `excludedNgoIds` when emailing active `BACKUP` NGOs via SES.
- State machine terminates cleanly on `CLAIMED`, `DELIVERED`, or `EXPIRED`, and marks unclaimed batches `EXPIRED` once `escalationCount >= maxEscalationCount` (default `2`).
