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
