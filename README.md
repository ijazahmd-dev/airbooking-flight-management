# AirBooking — Full-Stack Flight Booking Platform

AirBooking is a full-stack flight booking platform built with a **Modular Monolith** architecture using **Django / Django REST Framework** on the backend and **React + TypeScript + Vite** on the frontend.

---

## Architecture Overview

- **Backend (`backend/`)**: Modular Monolith Django project divided into four domain applications:
  - `apps.accounts` — Custom `User` model (`UUID`, `approval_status`, `role`), authentication, and user approval workflows.
  - `apps.flights` — Flight models, search/filtering, and external flight status provider integration.
  - `apps.bookings` — Transactional seat reservation, simulated payment, and trip management.
  - `apps.dashboard` — Platform statistics and administrative summaries.
- **Frontend (`frontend/`)**: Feature-based React + TypeScript application using Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form, Zod, Lucide React, and Sonner.
- **Infrastructure (`docker-compose.yml`)**: PostgreSQL 16 and Redis 7 with persistent named volumes and health checks.

---

## Python Version & Compatibility

- **Selected Python Version**: **Python 3.14.6**
- **Compatibility Rationale**: All core backend dependencies were verified against Python 3.14:
  - `Django 5.2.20` (LTS) explicitly supports Python 3.10–3.14.
  - `psycopg[binary] 3.3.10`, `celery[redis] 5.7.0`, `redis 8.2.0`, `djangorestframework 3.18.3`, `django-filter 26.2`, `django-cors-headers 4.9.0`, `django-environ 0.14.0`, `drf-spectacular 0.30.0`, and `requests 2.34.2` provide Python 3.14 support and prebuilt wheels.
  - Note: `celery[redis]` is required so `kombu[redis]` includes the `packaging` dependency at runtime.

---

## Prerequisites

- **Python**: `3.14` (tested with `3.14.6`)
- **Node.js & npm**: `Node.js 20+` (tested with `Node v26.11.1`, `npm 12.2.0`)
- **Docker & Docker Compose**: Docker Compose v2+ (tested with `v5.6.0`)

---

## Environment Configuration

> **Note**: Never commit `.env` files. Only `.env.example` templates are tracked in Git.

### Backend (`backend/.env`)

Copy the template and update secrets as needed:

```bash
cp backend/.env.example backend/.env
```

| Variable | Default (Dev) | Description |
| :--- | :--- | :--- |
| `DJANGO_ENV` | `development` | Settings module (`development` or `production`) |
| `DJANGO_SECRET_KEY` | `change-me-...` | Django secret key (must be strong in production) |
| `DJANGO_DEBUG` | `True` | Debug mode (`False` in production) |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated allowed hosts |
| `POSTGRES_DB` | `airbooking` | PostgreSQL database name |
| `POSTGRES_USER` | `airbooking` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `airbooking` | PostgreSQL password |
| `POSTGRES_PORT` | `5434` | Host port mapped to Postgres container `5432` |
| `DATABASE_URL` | `postgres://airbooking:airbooking@localhost:5434/airbooking` | Django database connection URL |
| `REDIS_PORT` | `6380` | Host port mapped to Redis container `6379` |
| `REDIS_URL` | `redis://localhost:6380/0` | Django cache Redis URL |
| `CELERY_BROKER_URL` | `redis://localhost:6380/1` | Celery broker URL |
| `CELERY_RESULT_BACKEND` | `redis://localhost:6380/2` | Celery result backend URL |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Allowed frontend origins |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost:5173` | Trusted CSRF origins |
| `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` | `15` | Access token lifetime in minutes |
| `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | `7` | Refresh token lifetime in days |
| `JWT_REFRESH_COOKIE_NAME` | `airbooking_refresh_token` | HttpOnly refresh cookie name |
| `JWT_REFRESH_COOKIE_SECURE` | `False` | Set `True` in HTTPS production |
| `JWT_REFRESH_COOKIE_SAMESITE` | `Lax` | Cookie SameSite attribute |
| `EMAIL_BACKEND` | `django.core.mail.backends.console.EmailBackend` | Email backend (console in development) |
| `AIRLABS_API_KEY` | *(empty)* | Optional AirLabs API key (falls back to local status data) |

*(Host ports `5434` and `6380` are used by default so containers do not conflict with locally installed PostgreSQL on `5432` or Redis on `6379`.)*

### Authentication, Cookie & CSRF Settings (Development vs. Production)

- **Access Token**: Short-lived JWT (`15` minutes by default), stored **in React memory only** (never `localStorage` or `sessionStorage`).
- **Refresh Token**: Stored in an `HttpOnly` cookie (`airbooking_refresh_token`) scoped to `path=/api/auth/`, with token rotation (`ROTATE_REFRESH_TOKENS=True`) and blacklisting (`BLACKLIST_AFTER_ROTATION=True`).
- **Development (`DJANGO_ENV=development`)**:
  - `JWT_REFRESH_COOKIE_SECURE=False`, `JWT_REFRESH_COOKIE_SAMESITE=Lax`
  - `CORS_ALLOW_CREDENTIALS=True`, `CORS_ALLOWED_ORIGINS=http://localhost:5173`, `CSRF_TRUSTED_ORIGINS=http://localhost:5173`
  - Use consistent `localhost` hostnames (not mixing `localhost` and `127.0.0.1`) so cookies and CSRF tokens match across ports `5173` and `8000`.
- **Production (`DJANGO_ENV=production`)**:
  - Enforces `JWT_REFRESH_COOKIE_SECURE=True`, `SESSION_COOKIE_SECURE=True`, `CSRF_COOKIE_SECURE=True`, and `X_FRAME_OPTIONS=DENY` over HTTPS.
- **CSRF Protection**: `POST /api/auth/login/`, `POST /api/auth/token/refresh/`, and `POST /api/auth/logout/` enforce Django CSRF validation (`X-CSRFToken` header paired with the `csrftoken` cookie issued by `GET /api/auth/csrf/`).

### Frontend (`frontend/.env`)

```bash
cp frontend/.env.example frontend/.env
```

| Variable | Default (Dev) | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:8000/api` | Base URL for backend REST API requests |

---

## Setup & Startup Instructions

### 1. Start Infrastructure (PostgreSQL 16 & Redis 7)

From the repository root:

```bash
docker compose up -d
docker compose ps
```

Wait until both `airbooking_postgres` and `airbooking_redis` report `(healthy)`.

### 2. Backend Setup & Run

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Update DJANGO_SECRET_KEY in backend/.env

python manage.py check
python manage.py migrate
python manage.py runserver 8000
```

In a separate terminal (with `backend/.venv` activated), start the Celery worker:

```bash
cd backend
source .venv/bin/activate
celery -A config worker --loglevel=INFO
```

### 3. Frontend Setup & Run

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

---

## Verification & API Documentation URLs

- **Frontend App**: `http://localhost:5173`
- **API Health Check**: `http://localhost:8000/api/health/`
- **Swagger UI**: `http://localhost:8000/api/docs/`
- **ReDoc**: `http://localhost:8000/api/redoc/`
- **OpenAPI Schema**: `http://localhost:8000/api/schema/`
- **Django Admin**: `http://localhost:8000/admin/`

---

## Flight API Endpoints & Search Examples

*(No new environment variables were added in Phase 3.)*

### Public Flight Endpoints

- `GET /api/flights/` (alias: `GET /api/flights/search/`) — Public paginated search excluding `CANCELLED` flights.
- `GET /api/flights/{id}/` — Public flight detail view.

#### Search Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `origin` | string | Matches origin IATA (`COK`) or airport name (`Cochin`) |
| `destination` | string | Matches destination IATA (`DEL`) or airport name (`Delhi`) |
| `departure_date` | `YYYY-MM-DD` | Filters flights departing on that date (timezone-aware) |
| `return_date` | `YYYY-MM-DD` | Accepted/validated for search compatibility |
| `min_price` / `max_price` | decimal | Ticket price range filters (`min_price <= max_price`) |
| `airline` | string | Matches airline IATA (`AI`) or airline name (`Air India`) |
| `status` | enum | `SCHEDULED`, `ON_TIME`, `DELAYED`, `BOARDING`, `DEPARTED`, `LANDED` |
| `ordering` | enum | `departure_time`, `-departure_time`, `ticket_price`, `-ticket_price`, `-available_seats`, `arrival_time` |
| `page` / `page_size` | integer | Pagination controls (`page_size` max `50`) |

Example request:

```bash
curl "http://localhost:8000/api/flights/?origin=COK&destination=DEL&departure_date=2026-12-20&min_price=100&max_price=250&ordering=ticket_price&page=1&page_size=10"
```

### Admin Flight Management Endpoints

Requires an approved `ADMIN` Bearer token:

- `GET /api/admin/flights/` — List/filter/search all flights (including `CANCELLED`).
- `POST /api/admin/flights/` — Create a new flight (`available_seats` defaults to `total_seats`).
- `GET /api/admin/flights/{id}/` — Retrieve full admin flight record.
- `PATCH /api/admin/flights/{id}/` — Partially update flight details or status.
- `DELETE /api/admin/flights/{id}/` — Delete flight (`409 Conflict` if associated bookings exist).

In the UI, sign in as an admin (`admin@airbooking.local` via `python manage.py seed_admin`) and open **Manage Flights** (`/admin/flights`) to add, edit, filter, or delete flights.

---

## Booking & Simulated Payment Workflow

### Booking Status Lifecycle

1. `PENDING_PAYMENT`: Created by `POST /api/bookings/` inside `transaction.atomic()` with `select_for_update()` locking the flight row, deducting `available_seats`, snapshotting `unit_price`, and computing `total_amount` on the server.
2. `CONFIRMED`: Reached when `POST /api/bookings/{id}/pay/` completes with simulated `SUCCESS`. Reserved seats remain deducted.
3. `FAILED`: Reached when simulated payment fails (`Payment.payment_status = FAILED`). Reserved seats are restored atomically (`seats_restored = True`).
4. `CANCELLED`: Reached when an eligible `PENDING_PAYMENT` or upcoming `CONFIRMED` booking is cancelled via `POST /api/bookings/{id}/cancel/` (or auto-expired after 15 minutes unpaid by the optional Celery task `expire_unpaid_booking`). Seats are restored atomically once.

### Simulated Payment Design

- No external payment gateway (Stripe/Razorpay) is integrated.
- The frontend selects only `payment_method` (`CARD`, `UPI`, `NET_BANKING`, `WALLET`) and **cannot** submit payment outcomes or booking statuses.
- Payment outcome is evaluated exclusively by `_evaluate_simulated_payment()` in `backend/apps/bookings/services.py` (succeeding for valid active reservations by default, and supporting controlled service-level `outcome_override` in automated tests).
- **Testing success & failure**:
  - Live UI / API (`POST /api/bookings/{id}/pay/`): tests the standard simulated `SUCCESS` flow end-to-end.
  - Automated backend tests (`apps.bookings.tests.test_bookings`): tests both `SUCCESS` and controlled `FAILED` outcomes, seat restoration, idempotency, cancellation rules, and concurrent overbooking prevention.

### Booking API Endpoints

All booking endpoints require an approved user JWT Bearer token (and admins can access/manage all bookings).

- `POST /api/bookings/` — Reserve seats and create a `PENDING_PAYMENT` booking.
- `GET /api/bookings/` — List user's own bookings (admins retrieve all unless `mine=true`). Supports filtering by `booking_status`, `payment_status`, `trip_type` (`upcoming` / `past`), `departure_from`, `departure_to`, `search`, `ordering`, `page`, and `page_size`.
- `GET /api/bookings/{id}/` — Retrieve booking, flight snapshot, passenger info, `can_cancel`, and payment details.
- `POST /api/bookings/{id}/pay/` — Process simulated payment (`CARD`, `UPI`, `NET_BANKING`, `WALLET`).
- `POST /api/bookings/{id}/cancel/` — Cancel eligible booking and restore seats atomically.
- `GET /api/admin/bookings/` — Administrator-only paginated listing of all platform bookings with the same filtering, sorting, and search parameters (including passenger email/name and booking reference).

### My Trips & Admin Booking Management UI

- **My Trips (`/my-trips`)**: Authenticated approved users can switch between *All Bookings*, *Upcoming Trips*, *Past Trips*, *Pending Payment*, *Cancelled*, and *Failed*, filter by payment status or departure dates, jump to pending payment checkout, open **Booking Details (`/my-trips/:id`)**, or cancel eligible bookings with a confirmation dialog.
- **Admin Booking Management (`/admin/bookings`)**: Administrators can search by booking reference, passenger email, or flight number, filter by booking/payment status or timeframe, and inspect read-only booking and payment records without altering financial snapshots.

Example create & pay requests:

```bash
# 1. Create booking
curl -X POST http://localhost:8000/api/bookings/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"flight":"<FLIGHT_UUID>","seats":2}'

# 2. Simulated payment
curl -X POST http://localhost:8000/api/bookings/<BOOKING_UUID>/pay/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"payment_method":"CARD"}'
```

*(Limitations: Simulated payment does not connect to a real processor; full "My Trips" listing and advanced trip management UI are scheduled for Phase 5.)*
