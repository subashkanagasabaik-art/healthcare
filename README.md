# Careflow Patient Management System

A beginner-friendly healthcare dashboard built with React, Redux Toolkit, NestJS, TypeORM, PostgreSQL, JWT, and Razorpay test checkout.

## Requirements

- Node.js 20 or newer and npm
- PostgreSQL 14 or newer
- Razorpay test-mode account credentials for checkout (the rest of the app works without them)

## Project layout

```text
frontend/          React + Vite + Redux Toolkit application
backend/           NestJS REST API and TypeORM entities
database/schema.sql PostgreSQL schema
```

## Run locally in VS Code

1. Open this folder in VS Code.
2. Create a PostgreSQL database named `patient_management`.
3. In a PostgreSQL query tool, run `database/schema.sql` against that database.
4. Open a terminal in `backend`, copy `.env.example` to `.env`, and set `DATABASE_URL`, a long `JWT_SECRET`, and `FRONTEND_URL`. Add Razorpay test keys to enable online payments.
5. Install and start the API:

   ```powershell
   cd backend
   npm install
   npm run seed
   npm run start:dev
   ```

   Before running the seed, set `SEED_ADMIN_PASSWORD` (at least 8 characters); optionally set `SEED_ADMIN_EMAIL`. The default account email is `admin@example.com`. In PowerShell, for example:

   ```powershell
   $env:SEED_ADMIN_PASSWORD = "choose-a-local-password"
   npm run seed
   ```

6. Open a second VS Code terminal in `frontend`, optionally copy `.env.example` to `.env`, then run:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

7. Open the Vite URL shown in the terminal (normally `http://localhost:5173`) and sign in with the seeded email and password.

The API listens on port `3000` by default. Keep the `.env` files local and never commit real credentials. Schema changes are explicit in `database/schema.sql`; TypeORM synchronization is disabled.

## Environment

Backend variables are documented in `backend/.env.example`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign API access tokens |
| `JWT_EXPIRES_IN` | Token lifetime (defaults to `1d`) |
| `PORT` | API port (defaults to `3000`) |
| `FRONTEND_URL` | Allowed browser origin for CORS |
| `RAZORPAY_KEY_ID` | Razorpay test Key ID; returned to the authenticated checkout client |
| `RAZORPAY_KEY_SECRET` | Server-only Razorpay secret; never sent to the frontend |
| `SEED_ADMIN_EMAIL` | Optional email for the seed account |
| `SEED_ADMIN_PASSWORD` | Required password used only by the seed command |

Set `VITE_API_URL` in `frontend/.env` if the backend is not at `http://localhost:3000`.

## API overview

All endpoints except `POST /auth/login` require `Authorization: Bearer <accessToken>`. Requests and responses use JSON. DTO validation rejects unknown fields and invalid values.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Authenticate and return a JWT and user profile |
| GET | `/dashboard/summary` | Database-backed counts, totals, and recent activity |
| GET | `/patients?search=&gender=` | List and filter patients |
| GET | `/patients/:id` | Patient details and associated bills |
| POST | `/patients` | Create a patient |
| PATCH | `/patients/:id` | Update a patient |
| DELETE | `/patients/:id` | Delete a patient without bills |
| GET | `/bills` | List bills with patient details |
| GET | `/bills/:id` | Bill and payment details |
| POST | `/bills` | Create a pending bill; total is calculated by the API |
| PATCH | `/bills/:id` | Update an unpaid bill |
| DELETE | `/bills/:id` | Delete an unpaid bill |
| POST | `/payments/order/:billId` | Create a Razorpay order for a non-paid bill |
| POST | `/payments/verify` | Verify HMAC-SHA256 signature and atomically mark payment and bill Paid |
| POST | `/payments/failure` | Record a failed or cancelled checkout attempt |
| GET | `/payments/bill/:billId` | Payment history for a bill |

## Data relationships

- A patient can have many bills. The patient foreign key uses `ON DELETE RESTRICT`, so patients with bills cannot be removed.
- A bill can have many payment attempts. The payment foreign key uses `ON DELETE CASCADE`; unpaid bills can be removed with their attempt history.
- User emails and patient emails are unique. Monetary values use PostgreSQL `NUMERIC(12,2)`; the schema checks total = amount + tax.
- Passwords are bcrypt hashes. Passwords and Razorpay secrets are never returned by API endpoints.

## Payment setup and safety

Set test credentials from the Razorpay dashboard in the backend `.env`. The API creates an INR order using the stored bill total. The browser only receives the public Key ID and order details. The API verifies `HMAC_SHA256(order_id + "|" + payment_id, key_secret)` with a constant-time comparison before persisting Paid status in a database transaction. A browser-provided payment status is never accepted as proof of payment.

If Razorpay keys are unset, checkout reports a configuration error and the patient, bill, and dashboard APIs remain usable. Use test-mode credentials and test payment instruments only during development.

## Build checks

Run `npm run build` in both `backend` and `frontend`. Start PostgreSQL and the backend before testing authenticated workflows in the browser.
