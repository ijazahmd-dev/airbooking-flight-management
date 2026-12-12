# AirBooking — Full-Stack Flight Booking Platform

AirBooking is a full-stack flight reservation and operations platform built with a **Modular Monolith** architecture using **Django & Django REST Framework** on the backend and **React, TypeScript, Vite & Tailwind CSS** on the frontend.

---

## 1. Overview & Key Features

- **Administrator-Gated Onboarding**: Public signup assigns `PENDING` approval and `USER` role; only `APPROVED` accounts can log in (`403` error codes otherwise). Admins approve or reject users and dispatch asynchronous email notifications.
- **JWT + Cookie Authentication**: Short-lived in-memory access tokens combined with rotated/blacklisted `HttpOnly` refresh cookies (`SameSite=Lax`) and CSRF protection.
- **Flight Search & Live Telemetry**: Multi-filter search (`origin`, `destination`, `departure_date`, price range, airline, status, ordering, pagination), airport/airline autocomplete, and AirLabs v9 status integration with Redis caching and `DEMO` fallback.
- **Booking & Simulated Payment**: Concurrency-safe seat reservation (`PENDING_PAYMENT` -> `CONFIRMED` / `FAILED` / `CANCELLED`), server-computed fare snapshots, simulated checkout (`CARD`, `UPI`, `NET_BANKING`, `WALLET`), pre-departure cancellation with atomic seat restoration, and My Trips history.
- **Passenger Reviews & Flight Alerts**: Verified post-arrival passenger reviews and ratings, asynchronous email alerts for bookings, payments, cancellations, meaningful delays (`>= 15` minutes or `DELAYED`), and flight cancellations.
- **Admin Console**: Platform analytics dashboard (`/admin/dashboard`), user approvals (`/admin/users`), flight CRUD and AirLabs import (`/admin/flights`), booking inspection (`/admin/bookings`), review moderation (`/admin/reviews`), and email notification logs/retries (`/admin/notifications`).

---

## 2. Technology Stack

- **Backend**: Python (`3.14.6`), Django (`5.2`), Django REST Framework (`3.18`), Simple JWT (`token_blacklist`), `django-filter`, `django-cors-headers`, `django-environ`, `drf-spectacular`, Celery (`[redis]`), PostgreSQL (`psycopg`), Redis. See [backend/requirements.txt](backend/requirements.txt).
- **Frontend**: React (`19.1`), TypeScript (`5.8`), Vite (`6.3`), Tailwind CSS (`v4`), React Router (`7`), TanStack Query (`v5`), Axios, React Hook Form, Zod, Lucide React, Sonner. Testing with Vitest and React Testing Library. See [frontend/package.json](frontend/package.json).
- **Infrastructure**: Docker Compose (`postgres:16-alpine` on host port `5434`, `redis:7-alpine` on host port `6380`). See [docker-compose.yml](docker-compose.yml).

---

## 3. Architecture Overview

AirBooking separates domain responsibilities into six Django applications behind a single REST API (`/api/`), paired with a feature-based React SPA:

```mermaid
flowchart LR
    SPA["React + TypeScript SPA<br/>(Vite, TanStack Query, Axios)"] -->|REST + JWT + HttpOnly Cookie + CSRF| API["Django + DRF Modular Monolith"]
    API --> APPS["accounts | flights | bookings | reviews | notifications | dashboard"]
    APPS --> PG[("PostgreSQL 16")]
    APPS --> RD[("Redis 7 (Cache & Broker)")]
    RD --> CEL["Celery Worker & Beat<br/>(Emails, Flight Sync, Expiry)"]
    APPS --> AL["AirLabs API v9 (Optional)"]
```

---

## 4. Simplified Project Structure

```text
AirBooking/
├── docker-compose.yml
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/                 # Settings (base/dev/prod), root URLs, Celery app
│   └── apps/
│       ├── accounts/           # Custom User model, JWT/CSRF auth, approvals, rate throttling
│       ├── flights/            # Flight catalog, search filters, AirLabs adapter, sync tasks
│       ├── bookings/           # Booking/Payment models, seat locking, cancellation, expiry
│       ├── reviews/            # Post-journey passenger reviews, summaries, moderation
│       ├── notifications/      # Notification logs, email templates, Celery delivery & recovery
│       └── dashboard/          # Admin KPI aggregations and provider health
└── frontend/
    ├── package.json
    ├── .env.example
    └── src/
        ├── app/                # Providers, lazy AppRouter, RouteGuards
        ├── components/         # AppShell, ErrorBoundary, shared UI
        ├── features/           # auth, flights, bookings, reviews, notifications, admin
        ├── lib/                # Axios client (CSRF/refresh) and QueryClient
        └── test/               # Vitest test suites
```

---

## 5. Prerequisites

- **Python**: `3.13` or `3.14` (tested with `3.14.6`)
- **Node.js & npm**: Node.js `20+` (tested with `v26.11.1` / `npm 12.2.0`)
- **Docker & Docker Compose**: Compose v2+

---

## 6. Local Installation & Environment Configuration

1. Clone the repository and copy environment templates from the project root:

```bash
git clone <repository-url>
cd AirBooking
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

2. Review [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example):
   - **Required Core Settings**: `DJANGO_SECRET_KEY`, `DATABASE_URL` (`postgres://airbooking:airbooking@localhost:5434/airbooking`), `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `CORS_ALLOWED_ORIGINS` (`http://localhost:5173`), `CSRF_TRUSTED_ORIGINS`, `FRONTEND_BASE_URL`, and `VITE_API_BASE_URL` (`http://localhost:8000/api`). Keep `localhost` consistent in development for cookie/CSRF matching.
   - **Optional AirLabs Integration**: Leave `AIRLABS_API_KEY` empty to use local/demo status fallback (`DEMO`), or add a backend key (`AIRLABS_ENABLED=True`) for live v9 lookups and schedule imports.
   - **Optional Gmail SMTP Delivery**: Leave `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` in development to print emails to worker logs. For real Gmail delivery, set `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend` alongside `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` (Google 16-character App Password), and `DEFAULT_FROM_EMAIL`.

---

## 7. Running the Application

Start PostgreSQL and Redis first:

```bash
docker compose up -d
```

Set up the backend virtual environment, install dependencies, apply migrations, seed data, and start Django:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_admin
python manage.py seed_flights        # Optional local sample flights
python manage.py runserver 8000
```

*(Alternatively, run `python manage.py createsuperuser` instead of `seed_admin`, or run `python manage.py import_airlabs_flights` when `AIRLABS_API_KEY` is set.)*

In separate terminals (from `backend/` with `.venv` active), start Celery Worker and Celery Beat:

```bash
celery -A config worker --loglevel=INFO
celery -A config beat --loglevel=INFO
```

In another terminal, install frontend packages and start Vite:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:5173` | API Health Check: `http://localhost:8000/api/health/`

---

## 8. API Documentation & Important Endpoints

- **Swagger UI**: `http://localhost:8000/api/docs/`
- **ReDoc**: `http://localhost:8000/api/redoc/`
- **OpenAPI Schema**: `http://localhost:8000/api/schema/`
- **Static OpenAPI Specification**: [docs/openapi.yaml](docs/openapi.yaml)
- **Additional Features Summary**: [docs/ADDITIONAL_FEATURES.md](docs/ADDITIONAL_FEATURES.md)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/csrf/` | Public | Set `csrftoken` cookie |
| `POST` | `/api/auth/register/` | Public (`15/hour` IP) | Register `PENDING` `USER` account |
| `POST` | `/api/auth/login/` | Public (`10/minute` IP) | Issue access token + HttpOnly refresh cookie |
| `POST` | `/api/auth/token/refresh/` | Public (Cookie + CSRF) | Rotate refresh token and renew access JWT |
| `POST` | `/api/auth/logout/` | Public (Cookie + CSRF) | Blacklist refresh token and clear cookie |
| `GET`, `PATCH` | `/api/auth/me/` | Approved User | Retrieve or update own profile |
| `GET` | `/api/flights/`, `/api/flights/{id}/` | Public | Search non-cancelled flights and view details |
| `GET` | `/api/flights/{id}/status/` | Public | Normalized live/cached/demo flight status |
| `GET`, `POST` | `/api/bookings/` | Approved User | List own bookings or reserve seats (`POST` only throttled) |
| `GET` | `/api/bookings/{id}/` | Owner or Admin | View booking dossier and payment state |
| `POST` | `/api/bookings/{id}/pay/`, `/cancel/` | Owner or Admin | Complete simulated payment or cancel eligible trip |
| `POST`, `PATCH` | `/api/reviews/`, `/api/reviews/{id}/` | Approved Owner | Submit or edit review after flight completion |
| `GET` | `/api/flights/{id}/reviews/`, `/summary/` | Public | Paginated visible reviews and rating distribution |
| `GET` | `/api/admin/dashboard/stats/` | Admin | Platform analytics, simulated revenue, provider health |
| `GET`, `POST` | `/api/admin/users/`, `/approve/`, `/reject/` | Admin | List users and approve/reject pending accounts |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/admin/flights/`, `/{id}/`, `/import-airlabs/` | Admin | Manage flights and import AirLabs schedules |
| `GET` | `/api/admin/bookings/` | Admin | Platform-wide read-only booking inspection |
| `GET`, `POST` | `/api/admin/reviews/`, `/{id}/hide/`, `/restore/` | Admin | Moderate review visibility |
| `GET`, `POST` | `/api/admin/notifications/`, `/{id}/retry/` | Admin | Inspect email logs and retry `FAILED` alerts |

*Note on permissions*: While the assignment PDF specifies authenticated flight discovery, the implemented flight search, details, status, and review summary endpoints intentionally allow public read access (`AllowAny`), whereas booking checkout, My Trips, reviews submission, and profile management require an authenticated, `APPROVED` account.

---

## 9. Authentication, Booking & Alert Workflows

1. **Onboarding & Login**: New signups start as `PENDING`. Admins approve or reject accounts in `/admin/users`. Approved users obtain an in-memory JWT access token (`15m`) and `HttpOnly` refresh cookie (`7d`).
2. **Booking & Checkout**: Booking creation (`POST /api/bookings/`) locks flight rows inside a transaction, calculates fare server-side, deducts seats into `PENDING_PAYMENT`, and clears seats automatically if unpaid or failed. `POST /api/bookings/{id}/pay/` processes simulated checkout and confirms the booking (`CONFIRMED`).
3. **My Trips, Reviews & Alerts**: Travelers manage itineraries at `/my-trips` and `/my-trips/:id`, review completed flights (`LANDED` or past arrival time), and receive asynchronous emails for bookings, cancellations, payment failures, flight delays (`>= 15` minutes or `DELAYED`), and flight cancellations.

---

## 10. Admin Access & Local Testing Credentials

Run `cd backend && .venv/bin/python manage.py seed_admin` to create or update the local evaluation administrator (strictly for local testing; never use default credentials in production):

- **Email**: `admin@airbooking.local`
- **Password**: `AdminPass123!`

Override defaults via `--email` / `--password` flags or `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables. Regular accounts can be registered via `/register` and approved inside `/admin/users`.

---

## 11. Running Automated Tests

**Backend (`backend/` with `.venv` active):**

```bash
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate --fail-on-warn
python manage.py test --noinput
```

**Frontend (`frontend/`):**

```bash
npm test
npm run typecheck
npm run build
```

---

## 12. Known Limitations & External Service Notes

- **Simulated Payments**: Payment methods (`CARD`, `UPI`, `NET_BANKING`, `WALLET`) are simulated server-side; no real payment gateway charge or monetary refund occurs.
- **AirLabs API Key**: Live flight tracking and schedule imports require a valid backend `AIRLABS_API_KEY`; without one (or on API errors), AirBooking falls back to cached snapshots or `DEMO` local data.
- **Email Delivery & SMTP**: Real emails require valid SMTP credentials (`backend/.env`) alongside running Celery worker and Beat processes. Standard SMTP does not guarantee two-phase commit, so worker crashes after SMTP relay acceptance can cause a duplicate retry (`at-least-once` delivery).
- **Rate Limiting**: Redis-backed DRF throttling provides application-level abuse mitigation and does not replace network/edge DDoS protection.
- **Evaluation Media**: UI screenshots are stored in [docs/screenshots/](docs/screenshots/README.md); demo videos are not bundled in the repository.
