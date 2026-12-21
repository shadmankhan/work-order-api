# Work Order API

REST API for a small work-order tracking system. Clients can create work orders, assign an owner, change status through a defined state machine, and list work orders with filters and pagination.

## Prerequisites

- Node.js 26.15.1 (see `.nvmrc`). Install from [nodejs.org](https://nodejs.org/) or with `nvm install` in the repo root. npm is included.
- Docker Desktop or Docker Engine with Compose (recommended): [Get Docker](https://docs.docker.com/get-docker/)
- PostgreSQL 16, only if you run the database without Docker: [postgresql.org/download](https://www.postgresql.org/download/)

## Setup

```bash
cp .env.example .env
docker compose up -d
npm ci
npm run db:migrate
npm run db:seed   # optional sample data
npm run dev       # http://localhost:3000
```

Stop PostgreSQL without deleting data:

```bash
docker compose down
```

Stop PostgreSQL and delete the persisted database volume. This removes local data:

```bash
docker compose down -v
```

API docs: [http://localhost:3000/api/docs](http://localhost:3000/api/docs)

Production-style run:

```bash
npm run build
npm start
```

### Without Docker

Create two databases on a local PostgreSQL 16 server, then point the URLs at them:

```sql
CREATE DATABASE work_orders;
CREATE DATABASE work_orders_test;
```

Put the connection strings in `.env`, which the API loads on startup:

```bash
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/work_orders
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/work_orders_test
```

If you set them in the shell instead, export them so the Node.js process can read them:

```bash
export DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/work_orders
export TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/work_orders_test
```

`npm test` migrates the test database automatically. It never uses `DATABASE_URL` when `NODE_ENV=test`.

## Scripts

| Script                    | Purpose                                   |
| ------------------------- | ----------------------------------------- |
| `npm run dev`             | Start the API in watch mode               |
| `npm run build`           | Compile TypeScript to `dist/`             |
| `npm start`               | Run the compiled build                    |
| `npm run db:migrate`      | Apply migrations                          |
| `npm run db:migrate:down` | Roll back the last migration              |
| `npm run db:seed`         | Insert sample users and work orders       |
| `npm test`                | Run unit, integration, and database tests |
| `npm run lint`            | ESLint                                    |
| `npm run typecheck`       | `tsc --noEmit`                            |

## Architecture

```
routes → controller → service → repository → PostgreSQL
```

- **Routes** declare the HTTP method and path and attach request validation.
- **Controllers** translate HTTP requests into service calls. They contain no business rules and no SQL.
- **Services** enforce business rules, including status transitions, and own transaction boundaries.
- **Repositories** contain all SQL, via Kysely. They accept a transaction handle so a service can compose several writes atomically.

Request validation uses Zod. Validated values are stored on `res.locals` because Express 5 exposes `req.query` as a read-only getter.

## Data model

### `users`

| Column       | Notes                              |
| ------------ | ---------------------------------- |
| `id`         | UUID primary key                   |
| `name`       | Required, not blank                |
| `email`      | Required; unique on `lower(email)` |
| `created_at` | UTC timestamp                      |

Users exist only so a work order owner is a real foreign key. There is no authentication.

### `work_orders`

| Column                     | Notes                                        |
| -------------------------- | -------------------------------------------- |
| `id`                       | UUID primary key                             |
| `title`                    | Required, not blank, max 200 characters      |
| `description`              | Required, not blank, max 5000 characters     |
| `priority`                 | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`          |
| `status`                   | Starts as `OPEN`                             |
| `owner_id`                 | Optional FK to `users`, `ON DELETE SET NULL` |
| `created_at`, `updated_at` | UTC timestamps                               |

### `work_order_status_history`

Audit records of status changes, written in the same transaction as the corresponding work-order status update: `work_order_id`, `from_status`, `to_status`, `changed_at`. A check constraint rejects a row whose from and to statuses are equal. Deleting a work order cascades to its history.

### Indexes

Listing is always ordered by `created_at DESC, id DESC`. Each supported filter combination has an index that ends with those sort columns:

- `(status, priority, created_at DESC, id DESC)`
- `(status, created_at DESC, id DESC)`
- `(priority, created_at DESC, id DESC)`
- `(created_at DESC, id DESC)`
- `(owner_id)`

### Design choices

- UUID primary keys provide non-sequential resource identifiers for use in URLs. They are not an authorization mechanism.
- PostgreSQL enums keep priority and status values constrained at the database. Adding a value requires a migration.
- Owner deletion sets `owner_id` to null so work orders are kept.
- Check constraints, the foreign key, and the unique email index enforce integrity even if a row is written outside the API.
- Status transition rules live only in application code (`status-machine.ts`). They are business rules, so they have one source of truth. The database enforces referential integrity, uniqueness, and value constraints. The service uses transactions to keep related writes atomic.
- `updated_at` is set by the repository on status and owner changes.

## Status transitions

| From          | Allowed to                          |
| ------------- | ----------------------------------- |
| `OPEN`        | `IN_PROGRESS`, `CANCELLED`          |
| `IN_PROGRESS` | `ON_HOLD`, `COMPLETED`, `CANCELLED` |
| `ON_HOLD`     | `IN_PROGRESS`, `CANCELLED`          |
| `COMPLETED`   | none                                |
| `CANCELLED`   | none                                |

A status update runs in one transaction:

1. Lock the work order row (`SELECT … FOR UPDATE`).
2. Reject the change with `409` if the transition is not allowed.
3. Update the status and `updated_at`.
4. Insert a history row.
5. Commit. Any failure rolls the whole change back.

The row lock serializes concurrent status updates, ensuring each transition is validated against the latest committed status.

Owner assignment uses the same pattern: lock the work order row, then update `owner_id` and `updated_at` in one transaction. If the owner is already set to the requested value, the row is returned unchanged.

## API

Successful single-resource responses use `{ "data": ... }`. Lists use `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.

Errors use one shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "title", "message": "Title is required" }]
  }
}
```

| Method  | Path                          | Success                                    |
| ------- | ----------------------------- | ------------------------------------------ |
| `POST`  | `/api/users`                  | 201                                        |
| `POST`  | `/api/work-orders`            | 201                                        |
| `GET`   | `/api/work-orders`            | 200                                        |
| `GET`   | `/api/work-orders/:id`        | 200                                        |
| `PATCH` | `/api/work-orders/:id/status` | 200                                        |
| `PATCH` | `/api/work-orders/:id/owner`  | 200                                        |
| `GET`   | `/health`                     | 200, or 503 if the database is unreachable |

### Examples

Create a user:

```bash
curl -sS -X POST http://localhost:3000/api/users \
  -H 'content-type: application/json' \
  -d '{"name":"Alex Rivera","email":"alex.rivera@example.com"}'
```

Create a work order:

```bash
curl -sS -X POST http://localhost:3000/api/work-orders \
  -H 'content-type: application/json' \
  -d '{"title":"Replace HVAC filter","description":"Building B, 3rd floor","priority":"HIGH"}'
```

List with filters. Sort order is `createdAt DESC, id DESC`. The `id` tie-breaker keeps pagination stable when timestamps match. Default `page` is `1`, default `limit` is `20`, and the maximum `limit` is `100`.

```bash
curl -sS 'http://localhost:3000/api/work-orders?status=OPEN&priority=HIGH&page=1&limit=10'
```

Get one work order:

```bash
curl -sS http://localhost:3000/api/work-orders/<id>
```

Change status:

```bash
curl -sS -X PATCH http://localhost:3000/api/work-orders/<id>/status \
  -H 'content-type: application/json' \
  -d '{"status":"IN_PROGRESS"}'
```

Assign or clear an owner (`ownerId` may be `null`):

```bash
curl -sS -X PATCH http://localhost:3000/api/work-orders/<id>/owner \
  -H 'content-type: application/json' \
  -d '{"ownerId":"<user-id>"}'
```

| Status | Code                        | When                           |
| ------ | --------------------------- | ------------------------------ |
| 400    | `VALIDATION_ERROR`          | Invalid body, params, or query |
| 400    | `MALFORMED_JSON`            | Body is not valid JSON         |
| 404    | `NOT_FOUND`                 | Unknown work order or route    |
| 409    | `INVALID_STATUS_TRANSITION` | Status change is not allowed   |
| 409    | `CONFLICT`                  | Email already exists           |
| 422    | `REFERENCE_NOT_FOUND`       | Owner id does not exist        |
| 500    | `INTERNAL_ERROR`            | Unexpected failure             |

## Tests

```bash
docker compose up -d
npm test
```

Tests run against PostgreSQL, not mocks. They cover successful requests, validation failures, missing records, status transitions, constraints, transaction rollback, and concurrent status updates.

## Assumptions

The API uses the following defaults and business rules:

- Priority values are `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
- Status values are `OPEN`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `CANCELLED`.
- New work orders start as `OPEN`. Status changes only through the status endpoint.
- Repeating the current status is rejected with `409`.
- `description` is required.
- Title is at most 200 characters; description is at most 5000. Neither may be blank.
- A user needs a non-blank name and email. Email uniqueness is case-insensitive. Email format is not otherwise validated.
- Owner changes are allowed in every status, including `COMPLETED` and `CANCELLED`.
- Setting the owner to the value it already has returns `200` and does not change `updated_at`.
- List filters accept one `status` and one `priority`.
- Unknown JSON fields are rejected.
- Timestamps are UTC.

## Known limitations

- Offset pagination gets slower on deep pages, and inserts can shift later pages. Keyset pagination would avoid that.
- There is no general update or delete endpoint for work orders.
- Status history is stored but not exposed by an endpoint.
- Transition rules are enforced by the API only. A direct SQL update of `work_orders.status` bypasses them and writes no history row.
- There is no authentication, rate limiting, or multi-tenancy.
