# DGKeys — Digital Game Key Storefront & Order System

[![CI](https://github.com/sing198/OMS/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/sing198/OMS/actions/workflows/backend-ci.yml)

**React · Vite · Tailwind CSS · Go (Gin, GORM) · PostgreSQL · JWT**

**[Live Demo](https://oms-lemon.vercel.app/) · [Architecture & Case Study](https://thanaphat-ku.is-a.dev/#case-study-OMS) · [Author Portfolio](https://thanaphat-ku.is-a.dev)**

DGKeys is a full-stack digital game key storefront with a React frontend, a Go (Gin) REST API, and a PostgreSQL database engineered for safe concurrent checkouts.

Customers can browse games, keep a cart, apply coupons, and view their orders and delivered game keys. Admins can manage products, upload images, update order statuses, expire abandoned pending orders, and suspend accounts. Super admins can also change user roles and read the admin activity log. The interface includes Thai and English translations.

Checkout supports **Reserve & Pay Later** and an opt-in **sandbox payment**. The sandbox sends a signed payment event and delivers generated demo keys in My Orders. Pending reservations expire after 30 minutes by default, and a background job releases their stock. The sandbox uses simulated payments and demo keys.

## Running locally

You need Go 1.26.5 or later, Node.js 24 (the version in `.nvmrc`), and a PostgreSQL database. Supabase works too if you prefer a hosted database.

```bash
git clone https://github.com/sing198/OMS.git
cd OMS
```

### Backend

```bash
cd oms-backend
cp .env.example .env
```

Set `DATABASE_URL` to your database connection string. Generate a secret with the command below and use its output as `JWT_SECRET`:

```bash
openssl rand -hex 32
```

The server requires a secret of at least 32 bytes. It creates or updates the database tables on startup, so use a development database when trying it out.

```bash
go run .
```

The API runs on `http://localhost:8080`. You can check it at `/ping`. Uploaded images are saved in `oms-backend/uploads/`.

### Frontend

Open another terminal from the repository root:

```bash
cd oms-frontend
nvm use
cp .env.example .env
npm ci
npm run dev
```

If you don't use nvm, install Node.js 24 before running these commands and skip `nvm use`.

Open `http://localhost:5173`. The frontend uses `VITE_API_URL` from `.env`, which defaults to `http://localhost:8080`.

New accounts have the `customer` role. To try the admin pages, register an account and change that account's role to `superadmin` directly in your development database. There is no seeded admin account.

## Sandbox payment demo

1. In the backend `.env`, set `PAYMENT_SANDBOX=true` and use a separate `WEBHOOK_SECRET` generated with `openssl rand -hex 32`. Restart the backend. Use a development database with a product that has stock.
2. Sign in as a customer, add a product, and choose **Test payment** at checkout. My Orders shows the demo keys after payment. **Reserve & Pay Later** lets you try the same payment from a pending order.
3. To demonstrate webhook retries, create a fresh **Reserve & Pay Later** order. Start with its order ID and its server-calculated total in satang (for example 149.00 THB is 14900 satang). Set `WEBHOOK_SECRET` in the shell to the same local sandbox secret as the API. Send the exact same signed payload three times before the reservation expires:

   ```bash
   order_id=123
   amount_minor=14900
   payload=$(printf '{"event_id":"demo-replay-%s","order_id":%s,"amount_minor":%s,"currency":"THB","status":"paid"}' "$order_id" "$order_id" "$amount_minor")
   signature=$(printf '%s' "$payload" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" | awk '{print $NF}')
   for attempt in 1 2 3; do
     curl --fail-with-body -sS http://localhost:8080/webhooks/payment \
       -H 'Content-Type: application/json' \
       -H "X-Webhook-Signature: sha256=$signature" \
       --data-binary "$payload"
     printf '\n'
   done
   ```

   The first response shows `outcome: fulfilled` and `duplicate: false`. The next two report `duplicate: true`. My Orders shows the same keys after each delivery and the stock stays at the quantity reserved at checkout.
4. For the expiry demo, set `ORDER_EXPIRY_MINUTES=1`, restart, and create another pending order. Leave it unpaid. After the reservation deadline, the next worker sweep cancels it and returns its stock. A signed payment arriving after the deadline cannot issue keys.

## Code layout

- `oms-backend/main.go` — models, authentication, and most API routes.
- `oms-backend/orders.go` — order validation, pricing, and stock reservation.
- `oms-backend/payments.go` — signed sandbox payments, event deduplication, and automatic fulfillment.
- `oms-backend/security_test.go` — authentication and order unit/regression tests.
- `oms-backend/checkout_integration_test.go` — concurrent PostgreSQL checkout integration tests (50-buyer race for the last key, oversell prevention, opposite-order cart deadlock prevention, and multi-item rollback).
- `oms-backend/payment_integration_test.go` — signed webhook retries, order ownership, and payment racing with expiry on PostgreSQL.
- `oms-frontend/src/pages/` — storefront and admin pages.
- `oms-frontend/src/locales/` — Thai and English translation files.
- `screenshots/` — screenshots of the application.

The frontend uses React, Vite, Tailwind CSS, Axios, and i18next. The backend uses Gin for HTTP routes and GORM for database access.

Passwords are hashed with bcrypt. Authentication uses JWTs, but account status and roles are read from the database on each authenticated request, so a ban or role change applies to existing sessions.

Order creation runs inside a database transaction. Product rows are locked in ID order before stock is checked and reduced. If a write or the commit fails, the API returns an error instead of confirming the order.

## Checks

From `oms-backend/`:

```bash
go test -race ./...
go vet ./...
```

The automated test suite covers invalid quantities, unavailable stock, transaction failures, and account permission enforcement. The PostgreSQL suite covers concurrent checkout, three deliveries of a signed payment event, and expiry racing with payment. Run it with `TEST_DATABASE_URL="postgres://.../oms_test?sslmode=disable" go test -race -count=1 -v ./...`. [GitHub Actions CI](.github/workflows/backend-ci.yml) runs these checks on pull requests and pushes to `main` or `codex/` branches.

From `oms-frontend/`:

```bash
npm run build
npm run lint
```

Both the production frontend bundle (`npm run build`) and backend test suite (`go test -race ./...`) pass.

## Key Features

- **Concurrent-Safe Stock Reservation & Automatic Rollback** — Row-level `FOR UPDATE` locking in deterministic product ID order prevents overselling and deadlocks under high concurrency.
- **Sandbox payments and demo key delivery** — The app verifies the HMAC signature, order total, and currency. It records the event and delivers keys in one transaction. Retries use the stored outcome, and buyers see their keys in My Orders.
- **Scheduled reservation expiry** — Payment and expiry lock the same order row. Expiry releases stock once, and a paid order keeps its reservation.

## Screenshots

![Product catalog](screenshots/homepage.png)

<details>
<summary>Storefront pages</summary>

### Product details

![Product details](screenshots/ProductDetails.png)

### Cart

![Cart](screenshots/cart.png)

### Checkout (earlier version)

![Earlier checkout screen](screenshots/checkout.png)

### Order history

![Order history](screenshots/myOrders.png)

</details>

<details>
<summary>Admin pages</summary>

### Products

![Product management](screenshots/AdminProducts.png)

### Orders

![Order management](screenshots/AdminOrders.png)

### Users

![User management](screenshots/AdminUsers.png)

### Coupons

![Coupon management](screenshots/AdminCoupons.png)

</details>
