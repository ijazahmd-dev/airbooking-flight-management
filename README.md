# AirBooking — Full-Stack Flight Booking Platform

AirBooking is a production-minded flight booking and aviation tracking platform built with a **Modular Monolith** architecture using **Django & Django REST Framework** on the backend and **React, TypeScript, Vite & Tailwind CSS** on the frontend.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Screenshots](#3-screenshots)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Project Directory Structure](#6-project-directory-structure)
7. [Prerequisites](#7-prerequisites)
8. [Local Installation Instructions](#8-local-installation-instructions)
9. [Environment Variable Configuration](#9-environment-variable-configuration)
10. [PostgreSQL & Redis Setup](#10-postgresql--redis-setup)
11. [Database Migration Instructions](#11-database-migration-instructions)
12. [Backend Startup](#12-backend-startup)
13. [Frontend Startup](#13-frontend-startup)
14. [Celery Worker & Beat Startup](#14-celery-worker--beat-startup)
15. [AirLabs API Configuration](#15-airlabs-api-configuration)
16. [API Documentation & Swagger URL](#16-api-documentation--swagger-url)
17. [Authentication & User Approval Workflow](#17-authentication--user-approval-workflow)
18. [Flight Search & Status Integration](#18-flight-search--status-integration)
19. [Booking & Simulated Payment Workflow](#19-booking--simulated-payment-workflow)
20. [Admin Functionality](#20-admin-functionality)
21. [Running Automated Tests](#21-running-automated-tests)
22. [Known Limitations & Production Checklist](#22-known-limitations--production-checklist)
23. [Test Credentials & Assignment Submission Checklist](#23-test-credentials--assignment-submission-checklist)

---

## 1. Project Overview

AirBooking provides an end-to-end airline reservation workflow with administrator-gated account onboarding, concurrency-safe seat locking, simulated checkout, personal trip management, real-time flight status tracking (AirLabs v9 + Redis cache + local fallback), and administrative analytics.

---

## 2. Key Features

- **Administrator-Approved Onboarding**: Public registration assigns `PENDING` approval and `USER` role; only `APPROVED` users can authenticate (`403 ACCOUNT_PENDING` / `403 ACCOUNT_REJECTED` otherwise). Approving or rejecting an account triggers an asynchronous notification email (via console in dev or Gmail SMTP when configured) using Celery `transaction.on_commit()`.
- **Hardened JWT Authentication**: Short-lived access tokens stored in React memory only, HttpOnly `airbooking_refresh_token` cookies with rotation + blacklisting, CSRF validation (`X-CSRFToken`), and DRF request rate throttling.
- **Public Flight Search & Discovery**: Multi-criteria filtering (`origin`, `destination`, `departure_date`, `min_price`, `max_price`, `min_seats`, `airline`, `status`, ordering, pagination) backed by `django-filter` and database indexes.
- **Concurrency-Safe Booking & Simulated Payment**: Two-step reservation (`PENDING_PAYMENT` -> `CONFIRMED` / `FAILED` / `CANCELLED`) using `transaction.atomic()` and `select_for_update()` row locking, server-side price snapshots, idempotent simulated payments, atomic seat restoration, and optional 15-minute unpaid expiry via Celery.
- **My Trips & Trip Details**: Filterable upcoming/past/status booking history (`/my-trips`, `/my-trips/:id`), pending-payment continuation, and confirmation-guarded booking cancellation.
- **Real-Time Flight Status Integration**: Dedicated AirLabs v9 adapter (`GET /api/v9/flight`) with status normalization, Redis fresh + 24h stale caching, periodic Celery Beat sync, explicit `LIVE` / `CACHED` / `DEMO` attribution, and strict isolation from seat inventory and payment data.
- **Administrator Suite**: KPI & revenue analytics dashboard (`/admin/dashboard`), booking trends, top routes, AirLabs provider health panel, pending approval queue (`/admin/users`), flight CRUD (`/admin/flights`), and read-only booking inspection (`/admin/bookings`).
- **Route-Level Code Splitting**: Lazy-loaded React route bundles with `React.lazy`, `Suspense`, and a top-level `ErrorBoundary`.

---

## 3. Screenshots

Screenshot capture guidelines and target filenames are organized in [`docs/screenshots/`](docs/screenshots/README.md):

| View | Route | File |
| :--- | :--- | :--- |
| Public Auth (Login / Register) | `/login`, `/register` | `docs/screenshots/01-login-register.png` |
| Flight Search & Results | `/` | `docs/screenshots/02-flight-search.png` |
| Flight Details & Live Status | `/flights/:id` | `docs/screenshots/03-flight-details-status.png` |
| Checkout & Simulated Payment | `/flights/:id/book`, `/bookings/:id/payment` | `docs/screenshots/04-booking-checkout-payment.png` |
| Confirmation & My Trips | `/my-trips`, `/my-trips/:id` | `docs/screenshots/05-booking-confirmation-my-trips.png` |
| Admin Analytics Dashboard | `/admin/dashboard` | `docs/screenshots/06-admin-dashboard.png` |
| User Approvals & Management | `/admin/users` | `docs/screenshots/07-admin-user-approvals.png` |
| Flight & Booking Management | `/admin/flights`, `/admin/bookings` | `docs/screenshots/08-admin-flights-bookings.png` |
| Swagger / OpenAPI Docs | `/api/docs/` | `docs/screenshots/09-swagger-openapi.png` |

---

## 4. Technology Stack

### Backend
- **Python**: `3.14.6` (verified compatible with all backend wheels below)
- **Framework**: Django `5.2.20`, Django REST Framework `3.18.3`
- **Authentication & Docs**: `djangorestframework-simplejwt` (`token_blacklist`), `drf-spectacular 0.30.0`
- **Filtering, CORS & Config**: `django-filter 26.2`, `django-cors-headers 4.9.0`, `django-environ 0.14.0`
- **Async, Cache & DB**: `psycopg[binary] 3.3.10`, `celery[redis] 5.7.0`, `redis 8.2.0`, `requests 2.34.2`

### Frontend
- **Core**: React 19, TypeScript, Vite 6
- **Styling & Icons**: Tailwind CSS v4, Lucide React, Sonner
- **Routing, Data & Forms**: React Router 7, TanStack Query v5, Axios (`withCredentials: true`), React Hook Form, Zod
- **Testing**: Vitest, React Testing Library, `@testing-library/jest-dom`, `jsdom`

### Infrastructure
- **Containers**: Docker Compose (`postgres:16-alpine` on host port `5434`, `redis:7-alpine` on host port `6380`)

---

## 5. System Architecture

AirBooking uses a **Modular Monolith** backend paired with a **feature-based** React SPA:

```mermaid
flowchart LR
    UI["React + TypeScript SPA<br/>(Vite / TanStack Query / Axios)"] -->|REST + HttpOnly Cookie + CSRF| API["Django + DRF Modular Monolith"]

    subgraph Backend Apps
        ACC["apps.accounts<br/>(Custom User, JWT, Approvals)"]
        FLT["apps.flights<br/>(Flights, Search, AirLabs Adapter)"]
        BKG["apps.bookings<br/>(Atomic Seat Lock, Simulated Pay)"]
        DSH["apps.dashboard<br/>(ORM Aggregations, Provider Health)"]
    end

    API --> ACC & FLT & BKG & DSH
    ACC & FLT & BKG & DSH --> PG[("PostgreSQL 16")]
    FLT & ACC --> RD[("Redis 7<br/>Cache & Broker")]
    RD --> CEL["Celery Worker & Beat<br/>(Emails, Flight Sync, Unpaid Expiry)"]
    FLT --> AL["AirLabs API v9<br/>(With Local DEMO Fallback)"]
```

---

## 6. Project Directory Structure

```text
AirBooking/
├── docker-compose.yml
├── README.md
├── docs/
│   └── screenshots/
│       └── README.md
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/
│   │   ├── celery.py
│   │   ├── urls.py
│   │   └── settings/
│   │       ├── base.py
│   │       ├── development.py
│   │       └── production.py
│   └── apps/
│       ├── accounts/       # Custom User (UUID), Auth views/services, Celery email tasks, tests
│       ├── flights/        # Flight model, Filters, AirLabs provider adapters, Celery sync tasks, tests
│       ├── bookings/       # Booking & Payment models, atomic services, expiry task, tests
│       └── dashboard/      # Dashboard stats serializers, ORM aggregations, provider health, tests
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── vitest.config.ts
    ├── .env.example
    └── src/
        ├── App.tsx
        ├── app/            # Providers (QueryClient, AuthContext) & Lazy Router + Route Guards
        ├── components/     # AppShell, ErrorBoundary, reusable UI & shared components
        ├── features/
        │   ├── auth/       # Login, Register, Pending/Rejected screens, Dashboard, Profile
        │   ├── flights/    # FlightSearchPage, FlightDetailsPage, FlightStatusPanel
        │   ├── bookings/   # BookFlightPage, BookingPaymentPage, Confirmation, MyTripsPage, Details
        │   └── admin/      # AdminDashboardPage, UserManagement, FlightManagement, BookingManagement
        ├── lib/            # Axios interceptors (memory JWT + CSRF + refresh queue) & QueryClient
        ├── test/           # Vitest + React Testing Library test suites
        ├── types/
        └── utils/
```

---

## 7. Prerequisites

- **Python**: `3.14` (tested with `3.14.6`)
- **Node.js & npm**: `Node.js 20+` (tested with `v26.11.1` and `npm 12.2.0`)
- **Docker & Docker Compose**: Compose v2+

---

## 8. Local Installation Instructions

Clone the repository and copy environment templates:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Never commit `backend/.env` or `frontend/.env` (both are ignored in `.gitignore`).

---

## 9. Environment Variable Configuration

### Backend (`backend/.env`)

| Variable | Default (Dev) | Description |
| :--- | :--- | :--- |
| `DJANGO_ENV` | `development` | Settings module (`development` or `production`) |
| `DJANGO_SECRET_KEY` | `change-me-...` | Cryptographic secret key (required & unique in production) |
| `DJANGO_DEBUG` | `True` | Debug mode (`False` in production) |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated allowed hostnames |
| `DATABASE_URL` | `postgres://airbooking:airbooking@localhost:5434/airbooking` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6380/0` | Redis URL for Django cache & provider status health |
| `CELERY_BROKER_URL` | `redis://localhost:6380/1` | Celery task queue broker |
| `CELERY_RESULT_BACKEND` | `redis://localhost:6380/2` | Celery result backend |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Allowed frontend SPA origins |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost:5173` | Trusted origins for CSRF-protected requests |
| `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` | `15` | Short-lived access token lifetime |
| `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | `7` | Refresh token cookie lifetime |
| `JWT_REFRESH_COOKIE_NAME` | `airbooking_refresh_token` | HttpOnly refresh cookie name |
| `JWT_REFRESH_COOKIE_SECURE` | `False` | Enforced `True` in `production.py` |
| `JWT_REFRESH_COOKIE_SAMESITE` | `Lax` | Cookie SameSite policy |
| `EMAIL_BACKEND` | `django.core.mail.backends.console.EmailBackend` | Email backend (`console.EmailBackend` in dev; set `django.core.mail.backends.smtp.EmailBackend` for Gmail SMTP) |
| `EMAIL_HOST` | `smtp.gmail.com` | SMTP server hostname |
| `EMAIL_PORT` | `587` | SMTP server port (`587` for STARTTLS, `465` for SSL) |
| `EMAIL_USE_TLS` | `True` | Use TLS (`True` on port `587`; mutually exclusive with SSL) |
| `EMAIL_USE_SSL` | `False` | Use SSL (`True` on port `465`; leave `False` when using TLS) |
| `EMAIL_HOST_USER` | *(empty)* | Gmail address for SMTP authentication |
| `EMAIL_HOST_PASSWORD` | *(empty)* | Google 16-character App Password (backend `.env` only; never commit or log) |
| `EMAIL_TIMEOUT` | `10` | SMTP socket timeout in seconds |
| `DEFAULT_FROM_EMAIL` | `noreply@airbooking.local` | Sender address (for Gmail SMTP, use your Gmail address or `AirBooking <you@gmail.com>`) |
| `AIRLABS_ENABLED` | `True` | Toggle external AirLabs lookups (`False` forces `DEMO`) |
| `AIRLABS_API_KEY` | *(empty)* | AirLabs API v9 key (backend-only; falls back to `DEMO` when unset) |
| `AIRLABS_BASE_URL` | `https://airlabs.co/api/v9` | AirLabs REST base URL |
| `AIRLABS_TIMEOUT_SECONDS` | `8` | HTTP timeout for provider calls |
| `FLIGHT_STATUS_CACHE_TTL_SECONDS` | `180` | Fresh Redis TTL for flight status |
| `FLIGHT_STATUS_SYNC_INTERVAL_SECONDS` | `300` | Celery Beat periodic sync interval |
| `SECURE_SSL_REDIRECT` | `True` (prod only) | Redirect HTTP -> HTTPS in `production.py` |
| `SECURE_HSTS_SECONDS` | `31536000` (prod only) | HSTS header duration in `production.py` |

### Gmail SMTP Configuration (Real Email Delivery)

By default, local development uses Django's console email backend (`django.core.mail.backends.console.EmailBackend`), printing approval and rejection emails to Celery worker logs without requiring SMTP credentials.

To send real emails through Gmail SMTP:
1. Enable **2-Step Verification** on your Google Account (`myaccount.google.com/security`).
2. Generate a **16-character App Password** under **Security -> 2-Step Verification -> App passwords**.
3. Update `backend/.env` (never commit `.env` or share the App Password):
   ```env
   EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USE_TLS=True
   EMAIL_USE_SSL=False
   EMAIL_HOST_USER=your-email@gmail.com
   EMAIL_HOST_PASSWORD=your-16-char-app-password
   EMAIL_TIMEOUT=10
   DEFAULT_FROM_EMAIL=AirBooking <your-email@gmail.com>
   ```
4. Restart the Django server and Celery worker so both load the updated SMTP environment variables.

### Frontend (`frontend/.env`)

| Variable | Default (Dev) | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:8000/api` | Backend API base URL |

*(Use consistent `localhost` hostnames across frontend and backend in development so `HttpOnly` refresh cookies and `csrftoken` cookies match reliably.)*

---

## 10. PostgreSQL & Redis Setup

Start PostgreSQL 16 and Redis 7 using Docker Compose from the repository root:

```bash
docker compose up -d
docker compose ps
```

Both `airbooking_postgres` (host port `5434`) and `airbooking_redis` (host port `6380`) include health checks and persistent named volumes (`postgres_data`, `redis_data`). Ports `5434` and `6380` avoid conflicts with default system installs on `5432` and `6379`.

---

## 11. Database Migration Instructions

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python manage.py check
python manage.py migrate
python manage.py seed_admin
python manage.py seed_flights          # Optional offline sample flights
python manage.py import_airlabs_flights # Fetch real live schedules when AIRLABS_API_KEY is set
```

---

## 12. Backend Startup

```bash
cd backend
source .venv/bin/activate
python manage.py runserver 8000
```

API health endpoint: `http://localhost:8000/api/health/`

---

## 13. Frontend Startup

```bash
cd frontend
npm install
npm run dev
```

Application URL: `http://localhost:5173`

---

## 14. Celery Worker & Beat Startup

Open two additional terminals (with `backend/.venv` activated) to process asynchronous approval emails, unpaid booking expiry tasks, and periodic flight status refreshes:

```bash
# Terminal A — Celery Worker
cd backend && source .venv/bin/activate
celery -A config worker --loglevel=INFO

# Terminal B — Celery Beat Scheduler
cd backend && source .venv/bin/activate
celery -A config beat --loglevel=INFO
```

---

## 15. AirLabs API Configuration

1. Obtain an API key from [AirLabs](https://airlabs.co/).
2. Set `AIRLABS_ENABLED=True` and `AIRLABS_API_KEY=<your-key>` inside `backend/.env` only. Never expose the key in `frontend/.env` or client bundles, and never log it.
3. Restart Django and Celery processes.

### Data Attribution & Fallback States
- **`LIVE`**: Freshly fetched from AirLabs `/api/v9/flight`, normalized via `apps/flights/providers/mapping.py`, cached in Redis for `FLIGHT_STATUS_CACHE_TTL_SECONDS` (`180s`), and persisted only to safe schedule/gate/status metadata.
- **`CACHED`**: Served from fresh Redis cache (`is_stale: false`) or 24-hour stale backup cache / prior synced DB snapshot when AirLabs is temporarily unreachable (`is_stale: true`).
- **`DEMO`**: Served from local database flight data when `AIRLABS_ENABLED=False`, `AIRLABS_API_KEY` is blank, or AirLabs returns no cached record.

External AirLabs data **never** overwrites `ticket_price`, `total_seats`, `available_seats`, `Booking`, or `Payment` records.

---

## 16. API Documentation & Swagger URL

- **Swagger UI**: `http://localhost:8000/api/docs/`
- **ReDoc**: `http://localhost:8000/api/redoc/`
- **OpenAPI Schema (JSON/YAML)**: `http://localhost:8000/api/schema/`

Validate schema integrity cleanly via:

```bash
cd backend && .venv/bin/python manage.py spectacular --validate --fail-on-warn
```

---

## 17. Authentication & User Approval Workflow

- `GET /api/auth/csrf/` — Sets `csrftoken` cookie for SPA requests.
- `POST /api/auth/register/` — Public signup (`approval_status=PENDING`, `role=USER`; strips/ignores privileged fields; throttled `10/min`).
- `POST /api/auth/login/` — CSRF-protected email/password login (`15/min` throttle); rejects pending (`403 ACCOUNT_PENDING`) and rejected (`403 ACCOUNT_REJECTED`) users; returns in-memory `access` JWT and sets `HttpOnly` refresh cookie.
- `POST /api/auth/token/refresh/` — CSRF-protected rotation & blacklisting (`60/min` throttle).
- `POST /api/auth/logout/` — CSRF-protected refresh token blacklist + cookie removal.
- `GET/PATCH /api/auth/me/` — Session hydration and safe profile updates (`first_name`, `last_name`).
- `GET /api/admin/users/`, `GET /api/admin/users/pending/`, `POST /api/admin/users/{id}/approve/`, `POST /api/admin/users/{id}/reject/` — Admin approval/rejection endpoints dispatching notification emails via Celery `transaction.on_commit()`.

---

## 18. Flight Search & Status Integration

- `GET /api/flights/` (alias `GET /api/flights/search/`) — Public paginated search excluding `CANCELLED` flights; supports `origin`, `destination`, `departure_date`, `return_date`, `min_price`, `max_price`, `min_seats`, `airline`, `status`, `ordering`, `page`, `page_size`.
- `GET /api/flights/{id}/` — Public flight detail snapshot.
- `GET /api/flights/{id}/status/` (`?refresh=true` optional) — Normalized status, delays, terminals/gates, `data_source` (`LIVE`, `CACHED`, `DEMO`), `is_stale`, `last_updated` (queries `/api/v9/flight` with `/api/v9/schedules` fallback).
- `POST /api/admin/flights/import-airlabs/` — Administrator endpoint (and **Import from AirLabs** modal in `/admin/flights`) to import live schedules from AirLabs `/api/v9/schedules` into PostgreSQL.
- Searching `GET /api/flights/` with an `origin` and `destination` that resolve to airport IATA codes automatically syncs live AirLabs schedules once per 10-minute Redis cooldown when `AIRLABS_API_KEY` is configured.

---

## 19. Booking & Simulated Payment Workflow

- `POST /api/bookings/` — Approved user reserves seats inside `transaction.atomic()` + `Flight.objects.select_for_update()`. Snapshots `unit_price`, computes `total_amount` server-side, creates `PENDING_PAYMENT` booking, and schedules optional 15-minute `expire_unpaid_booking`.
- `POST /api/bookings/{id}/pay/` — Simulated payment (`CARD`, `UPI`, `NET_BANKING`, `WALLET`). Idempotent under `select_for_update()`; `SUCCESS` marks booking `CONFIRMED`, while `FAILED` marks booking `FAILED` and atomically restores reserved seats once.
- `POST /api/bookings/{id}/cancel/` — Cancels `PENDING_PAYMENT` or upcoming `CONFIRMED` bookings (rejects post-departure cancellations) and restores seats atomically once.
- `GET /api/bookings/`, `GET /api/bookings/{id}/` — Scoped strictly to `booking.user == request.user` (unless `ADMIN`), supporting filtering by `booking_status`, `payment_status`, `trip_type` (`upcoming` / `past`), `departure_from`, `departure_to`, and `search`.

---

## 20. Admin Functionality

- `GET /api/admin/dashboard/stats/?days=14` — Aggregated user/flight/booking counts, **simulated booking revenue** (`CONFIRMED` bookings only), status distributions, daily booking trends, top routes, pending queue, recent activity, and AirLabs provider health telemetry.
- `GET/POST /api/admin/flights/`, `GET/PATCH/DELETE /api/admin/flights/{id}/` — Full flight lifecycle CRUD (`DELETE` returns `409 Conflict` when bookings exist via `on_delete=PROTECT`).
- `GET /api/admin/bookings/` — Read-only platform-wide booking & payment inspection.

---

## 21. Running Automated Tests

### Backend Tests & Checks

```bash
cd backend
.venv/bin/python manage.py check
.venv/bin/python manage.py makemigrations --check --dry-run
.venv/bin/python manage.py spectacular --validate --fail-on-warn
.venv/bin/python manage.py test --noinput -v 2
```

### Frontend Tests, Typecheck & Build

```bash
cd frontend
npm test
npm run typecheck
npm run build
```

---

## 22. Known Limitations & Production Checklist

### Known Limitations
- **Simulated Payments**: Payment processing is strictly simulated (`CARD`, `UPI`, `NET_BANKING`, `WALLET`) without a live payment gateway; payment failure handling is verified in automated service-level and API tests.
- **Email Delivery**: Uses Django's console email backend by default when SMTP is not configured, and supports real SMTP delivery (such as Gmail SMTP with a Google App Password) when enabled via `backend/.env`.
- **AirLabs Plan Scope**: Free/starter AirLabs plans enforce request quotas and may omit optional terminal/gate/telemetry fields for non-active or future flights; historical/untracked routes gracefully fall back to cached or `DEMO` data.
- **Rate-Limit Cache**: DRF throttling counters rely on Django's Redis cache backend in normal operation (and in-memory/Redis cache during test runs).

### Additional Work Required Before Production Deployment
- Configure an external SMTP or transactional email service (e.g., AWS SES, Postmark) via `EMAIL_BACKEND`.
- Serve the React build over HTTPS behind a reverse proxy (Nginx/Caddy) with `WSGI`/`ASGI` (`gunicorn`/`uvicorn`), terminating TLS and forwarding `X-Forwarded-Proto: https`.
- Collect static files (`python manage.py collectstatic`) and serve with WhiteNoise or object storage/CDN.
- Provision strong managed secrets (`DJANGO_SECRET_KEY`, PostgreSQL password, Redis auth), restrict `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` to production domains, and enable automated PostgreSQL backups + Celery worker monitoring.

---

## 23. Test Credentials & Assignment Submission Checklist

### Local Evaluation Accounts
- **Administrator Account**: Created locally via `cd backend && .venv/bin/python manage.py seed_admin`:
  - Default Email: `admin@airbooking.local`
  - Default Password: `AdminPass123!`
  - *(Override via `ADMIN_EMAIL` / `ADMIN_PASSWORD` or `--email` / `--password`; strictly for local evaluation.)*
- **Normal User Account**: Register via `/register` (`POST /api/auth/register/`), sign in as Administrator at `/admin/users` to approve the pending registration, then log in as the approved traveler at `/login`.

### Submission Checklist
- [x] Git repository cleanly structured with `.env` excluded via `.gitignore` and `.env.example` templates provided
- [x] Backend modular monolith (`accounts`, `flights`, `bookings`, `dashboard`), migrations, Swagger/OpenAPI docs (`/api/docs/`)
- [x] Frontend feature-based React SPA with lazy-loaded route code splitting and `ErrorBoundary`
- [x] Automated backend tests (`67` tests) and frontend tests (`8` Vitest tests) passing
- [x] Comprehensive `README.md` setup, workflow, and architecture documentation
- [ ] Interactive UI screenshots saved in `docs/screenshots/`
- [ ] Walkthrough demo video recorded showing registration approval, flight search/status, simulated booking/payment, My Trips cancellation, and Admin dashboard
