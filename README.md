# CreativeHub Africa — Phase 1 Backend Scaffold

Multi-vendor digital marketplace API for African creators — sell ready-made
websites, templates and courses. This is **Task 1** of the Phase 1 build
(marketplace core): the backend scaffold with full Prisma schema, JWT auth
with roles, seed data and a runnable Express server.

Built from the owner's project plan (`/home/team/shared/project.pdf`,
Sections 6 and 11): **Node.js + Express**, **Prisma ORM**, **JWT**,
**bcrypt**, SQLite for local dev (PostgreSQL in production).

> **Status:** Milestone 4 delivered — seller dashboard + admin panel (frontend
> and supporting admin/seller endpoints) are live and browser-verified. Buyer
> frontend (Milestone 3) is done. Still to come in later milestones: Multer
> uploads, the Flutterwave payment flow (orders are created with a
> `FLW-PENDING-*` placeholder ref and the seller balance is credited when an
> order is completed).

---

## Tech stack

| Layer      | Choice                                          |
| ---------- | ----------------------------------------------- |
| Backend    | Node.js + Express (plain JavaScript, CommonJS)  |
| Database   | SQLite via Prisma (local dev) → PostgreSQL (prod) |
| Auth       | JWT (jsonwebtoken) + bcryptjs password hashing  |
| Validation | Lightweight manual validation (no extra deps)   |

## Project structure

```
creativehub-africa/
├── prisma/
│   ├── schema.prisma          # Full schema: users, sellers, products, orders,
│   │                          #   reviews, withdrawals, courses, lessons, workspaces
│   ├── migrations/            # Prisma migration history (init migration applied)
│   ├── seed.js                # Idempotent sample-data seed
│   └── dev.db                 # SQLite database (git-ignored, created by migrate)
├── src/
│   ├── server.js              # Entry point — boots HTTP server
│   ├── app.js                 # Express app (middleware + routes)
│   ├── config/env.js          # Centralised env config (dotenv, validated)
│   ├── lib/prisma.js          # Shared PrismaClient
│   ├── middleware/
│   │   ├── auth.js            # authenticate (JWT) + optionalAuth + requireRole
│   │   └── error.js           # JSON 404 + central error handler
│   ├── controllers/
│   │   ├── auth.controller.js      # register / login / me
│   │   ├── users.controller.js     # admin/seller overviews
│   │   ├── admin.controller.js     # seller approval/commission, product moderation
│   │   ├── products.controller.js  # public listing/detail + seller CRUD (+ own list)
│   │   ├── reviews.controller.js   # buyer reviews (purchase required)
│   │   ├── orders.controller.js    # order creation + commission split
│   │   ├── withdrawals.controller.js # seller payouts + admin approval
│   │   └── courses.controller.js   # course listing + gated lesson access
│   ├── routes/
│   │   ├── index.js           # mounts /api/* routes + /api/health
│   │   ├── auth.routes.js
│   │   ├── users.routes.js
│   │   ├── admin.routes.js    # /api/admin/* (whole router admin-only)
│   │   ├── products.routes.js
│   │   ├── reviews.routes.js  # /api/products/:id/reviews
│   │   ├── orders.routes.js
│   │   ├── withdrawals.routes.js
│   │   └── courses.routes.js
│   └── utils/
│       ├── http.js            # ok() / fail() / HttpError / asyncHandler
│       └── marketplace.js     # categories/statuses, commission split, access checks
├── scripts/
│   └── mount-node-modules.sh  # restores node_modules bind-mount (this env)
├── .env.example               # template — copy to .env
├── .env                       # actual config (git-ignored)
└── package.json
```

Later tasks add `controllers/` + `routes/` files per domain (products, orders,
reviews, withdrawals, payments) — same pattern.

---

## Setup

Prerequisites: Node.js ≥ 18, npm.

```bash
cd creativehub-africa
npm install

# 1. Environment
cp .env.example .env        # then edit values (see below)
```

> In this workspace `.env` values **win** over ambient shell variables
> (`dotenv` runs with `override: true`). The container exports `PORT=80` by
> default; `.env` sets `PORT=4000`.

### Environment variables

| Variable              | Required | Default      | Purpose                                   |
| --------------------- | -------- | ------------ | ----------------------------------------- |
| `PORT`                | no       | `4000`       | API port                                  |
| `NODE_ENV`            | no       | `development`| `production` refuses insecure fallbacks   |
| `JWT_SECRET`          | **yes**  | (dev fallback with warning) | Signs JWTs. Generate: `openssl rand -base64 48` |
| `JWT_EXPIRES_IN`      | no       | `7d`         | Token lifetime                            |
| `DATABASE_URL`        | **yes**  | `file:./dev.db` | SQLite file (relative to `prisma/`) or Postgres URL |
| `DEFAULT_COMMISSION_RATE` | no   | `20`         | Platform commission % for new sellers     |
| `FLW_PUBLIC_KEY`      | later    | empty        | Flutterwave public key (payment milestone)|
| `FLW_SECRET_KEY`      | later    | empty        | Flutterwave secret key (payment milestone)|
| `FLW_WEBHOOK_SECRET`  | later    | empty        | Flutterwave webhook secret                |

---

## Database: SQLite now, PostgreSQL later

No PostgreSQL server exists in this environment, so the scaffold uses
**SQLite** (`file:./dev.db`) — everything runs end-to-end locally with zero
setup.

**To switch to PostgreSQL for production, three changes:**

1. In `prisma/schema.prisma` change the datasource provider:
   ```prisma
   datasource db {
     provider = "postgresql"   // was "sqlite"
     url      = env("DATABASE_URL")
   }
   ```
2. In `.env` set a Postgres connection string:
   ```
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public"
   ```
3. Re-apply migrations:
   ```bash
   npx prisma migrate dev      # creates a Postgres-compatible migration
   ```

Notes:
- `role`, `status` and `category` are `String` fields (not native enums) so
  the schema runs unchanged on both databases; allowed values are validated
  in the app layer (see comments in `schema.prisma`).
- The `workspaces.data` JSON column is supported on both providers.
- Commit the existing SQLite migration only if you keep SQLite; for Postgres
  you'll generate new migrations.

---

## Migrations & seed

```bash
# Apply schema to the database (creates prisma/dev.db on first run)
npx prisma migrate dev --name init

# Alternative (no migration history): npx prisma db push

# Load sample data (idempotent — safe to re-run)
npm run seed

# Inspect data
npx prisma studio
```

Seed creates: **1 admin, 4 sellers** (3 approved + 1 pending applicant),
**1 buyer**, **6 products** across all three categories (websites, templates,
a course), **1 course with 3 lessons**, **1 completed order** demonstrating
the commission split (29.00 → 5.80 platform fee + 23.20 seller earnings),
**1 review**, and **1 sample workspace**.

### Demo credentials

| Role   | Email                     | Password    |
| ------ | ------------------------- | ----------- |
| Admin  | `admin@creativehub.africa`| `Admin123!` |
| Seller | `keza@creativehub.africa` | `Seller123!`|
| Seller | `mukiza@creativehub.africa` | `Seller123!` |
| Seller | `uwera@creativehub.africa` | `Seller123!` |
| Seller | `diane@creativehub.africa` (pending) | `Seller123!` |
| Buyer  | `buyer@creativehub.africa`| `Buyer123!` |

---

## Run the server

```bash
npm start        # or: npm run dev  (auto-restart on change)
```

Server listens on `http://0.0.0.0:4000` (binds all interfaces).

### Smoke test

```bash
curl http://localhost:4000/api/health
# {"status":"ok","service":"creativehub-africa-api",...}

# Register a buyer
curl -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Aline","email":"aline@example.com","password":"password123","role":"buyer"}'

# Log in
curl -X POST http://localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@creativehub.africa","password":"Admin123!"}'
# → {"data":{"token":"eyJ...","user":{...}}}
```

---

## API reference (current)
All routes are prefixed `/api`. Auth: send `Authorization: Bearer <token>`.

| Method | Path                          | Access              | Description                            |
| ------ | ----------------------------- | ------------------- | -------------------------------------- |
| GET    | `/health`                     | public              | Health check                           |
| POST   | `/auth/register`              | public              | Register buyer/seller (seller → pending profile) |
| POST   | `/auth/login`                 | public              | Login, returns JWT                     |
| GET    | `/auth/me`                    | any authenticated   | Current user + seller profile          |
| GET    | `/users`                      | admin               | List all users                         |
| GET    | `/users/admin/overview`       | admin               | Platform stats (users/sellers/products/orders/revenue, pending withdrawals, recent orders) |
| GET    | `/users/seller/overview`      | seller              | Seller's listings, balance, earnings, pending withdrawals, recent orders |
| GET    | `/admin/sellers`              | admin               | All seller profiles (account, status, commission, balance, product counts) |
| PATCH  | `/admin/sellers/:id`          | admin               | `{"status":"approved"\|"rejected"\|"pending"}` and/or `{"commissionRate":0–100}` |
| GET    | `/admin/products`             | admin               | All products with seller info, `?status=draft\|published\|archived` |
| PATCH  | `/admin/products/:id`         | admin               | Moderation: `{"status":"published"\|"draft"\|"archived"}` (force-publish / archive / restore) |
| GET    | `/products`                   | public              | List published products (filters below) |
| GET    | `/products/own`               | seller              | Seller's own products (all statuses) with order counts — for the dashboard |
| GET    | `/products/:id`               | public*             | Product detail incl. course info; drafts visible only to owner/admin |
| POST   | `/products`                   | seller              | Create product (default status `draft`; course → Course row created) |
| PATCH  | `/products/:id`               | seller (owner)      | Edit own product (e.g. draft → published) |
| DELETE | `/products/:id`               | seller (owner)      | Archive own product (soft delete)     |
| POST   | `/products/:id/reviews`       | buyer               | Review a product (requires completed order, rating 1–5, one per buyer) |
| GET    | `/products/:id/reviews`       | public              | List reviews (newest first, with buyer name) |
| POST   | `/orders`                     | buyer               | Create order (pending) — computes amount/platform_fee/seller_earnings, generates `FLW-PENDING-*` ref |
| GET    | `/orders`                     | buyer / seller / admin | Buyer: own orders. Seller: orders on own products. Admin: all orders, `?status=pending\|completed\|refunded` |
| GET    | `/orders/:id`                 | buyer (own) / admin | Order detail with product + seller     |
| POST   | `/withdrawals`                | seller              | Request payout (amount > 0 and ≤ balance), status `pending` |
| GET    | `/withdrawals`                | seller / admin      | Seller: own requests. Admin: all       |
| PATCH  | `/withdrawals/:id`            | admin               | `{"action":"approve"}` deducts seller balance → `processed`; `{"action":"reject"}` → `rejected` |
| GET    | `/courses`                    | public              | Course products with lesson counts     |
| GET    | `/courses/:id/lessons`        | buyer w/ completed order · owning seller · admin | Lesson list (with video URLs) |
| GET    | `/courses/:id/lessons/:lessonId` | same as above     | Single lesson detail                   |

\* Product detail accepts an optional Bearer token so a draft's owner (or an
admin) can view non-published products; everyone else gets 404 for them.

**Products list query params:** `category` (`website|template|course`),
`search` (title substring), `sort` (`newest` default | `price_asc` |
`price_desc` | `rating`), `page` (default 1), `limit` (default 12, max 50).
Response: `{ data: { items: [...], pagination: { page, limit, total, totalPages } } }`.
Each item includes `avgRating`, `reviewCount` and `seller.businessName`.

**Commission split (Section 5 of the plan):** on order creation the buyer
pays the full `amount`; the platform deducts `platform_fee` at the seller's
`commission_rate` (fallback: `DEFAULT_COMMISSION_RATE`, 20%) and the
remainder is `seller_earnings`. The seller's balance is credited **when the
order is completed** — that step is the Flutterwave payment milestone; until
then orders stay `pending` with a `FLW-PENDING-*` placeholder ref.

**Withdrawal lifecycle:** seller requests → `pending` (balance NOT yet
deducted) → admin `approve` (balance deducted, status `processed`) or
`reject` (status `rejected`). Balance is re-checked at approval time so
pending requests can't overdraw. Flutterwave payout integration is a later
milestone.

**Registration rules:** `role` is optional (`buyer` default). `seller` creates
a seller profile with `status: "pending"` (admin approval is a later
milestone). `admin` cannot be self-assigned — admin accounts come from the
seed.

**Response format:** success → `{"data": ...}`; error → `{"error": {"message",
"code"}}` with proper HTTP status (400 validation, 401 unauthenticated, 403
forbidden, 404 not found, 409 duplicate).
---
## Environment notes for this workspace

- **`/home` is a small (300 MB) filesystem.** `node_modules` is bind-mounted
  from `/opt/creativehub-africa/node_modules` (the roomy overlay filesystem)
  so `npm install` works. If a restart drops the mount (symptom: `Cannot find
  module 'express'`), restore it with:
  ```bash
  sudo bash /home/team/shared/creativehub-africa/scripts/mount-node-modules.sh
  ```
- **npm cache** is kept at `/tmp/npm-cache` (not `~/.npm`) so it never fills
  `/home`. Future installs: `npm install --cache /tmp/npm-cache`.
- The container exports `PORT=80`; the app overrides it from `.env` (4000).
- The API deliberately uses port **4000** — port 3000 belongs to the team's
  public website.

---

## Scope & next steps
Done: schema, migrations, auth (register/login/me), role middleware, seed,
**Milestone 2 — the marketplace APIs** (products, reviews, orders with
commission split, withdrawals, courses/lessons), **Milestone 3 — the React
buyer frontend** (browse, product detail, checkout, orders, course player),
and **Milestone 4 — the seller dashboard and admin panel** (product manager,
sales, withdrawals, seller approval/commission, product moderation, platform
overview; the seller and admin frontends live in `client/src/pages/` under
`seller/` and `admin/` routes guarded by `RequireAuth role="seller|admin"`).
All verified end-to-end.
**Not in this task (later milestones):** Multer uploads and the Flutterwave
payment flow (keys pending — env placeholders are ready). Until payment
verification lands, orders are created `pending` with a `FLW-PENDING-*` ref,
and the seller balance is credited when an order is marked `completed`.

## Milestone 5 — Flutterwave payments (key setup + manual test)

**Status:** code complete and verified key-less (see `scripts/verify-m5.js`, 31/31
checks pass: initialize 503 when unconfigured, idempotent order completion,
exact seller balance credit, course access, webhook + verify logic).

**Key setup (owner action — keys still pending):**
1. Backend `.env`:
   - `FLW_PUBLIC_KEY=FLWPUBK-...` (test keys from the Flutterwave sandbox)
   - `FLW_SECRET_KEY=FLWSECK-...`
   - `FLW_WEBHOOK_SECRET=<any long random string>` — webhook events are only
     acted on when the `verif-hash` header matches AND re-verification against
     Flutterwave succeeds (by transaction id, falling back to tx_ref).
2. Client `client/.env`: `VITE_FLW_PUBLIC_KEY=<same public key>` — the inline
   checkout modal is only enabled when this is set.
3. Flutterwave dashboard → webhook URL: `https://<host>/api/payments/webhook`
   (method POST). Without a reachable webhook the buyer's return page
   reconciles via `GET /api/payments/verify/:orderId` (same idempotent path).

**Manual end-to-end test (sandbox):**
1. `npx prisma migrate reset --force && npm run seed`, start both servers.
2. Log in as `buyer@creativehub.africa / Buyer123!`, buy any product →
   `/checkout/:id` shows the Flutterwave modal.
3. Pay with Flutterwave sandbox card (e.g. 4811 1111 1111 1114, any future
   expiry/CVV) → redirect back to `/checkout/:id?status=successful&tx_ref=...`
   → page verifies → "Payment received!" with Download / Go-to-course button.
4. Confirm `/orders` shows the completed order, seller balance in
   `/admin/sellers` (or seller dashboard) increased by exactly `seller_earnings`,
   platform fee intact. Webhook failure/success both respond 200; duplicate
   webhook deliveries are ignored.
5. Key-less regression: run `node scripts/verify-m5.js` — all checks pass
   without keys.
