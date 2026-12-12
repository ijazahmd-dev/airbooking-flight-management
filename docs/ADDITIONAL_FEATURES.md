# Additional Features

Beyond the mandatory requirements of the AirBooking assignment, the repository implements the following enhancements across the backend API, background processing, and React frontend.

## Implemented Additional Features

### 1. Passenger Reviews & Ratings
Verified passengers can submit and edit 1–5 star ratings and optional comments (up to 1,500 characters) strictly for confirmed bookings whose flights have completed (`LANDED` or past arrival time). Includes atomic single-review locks per booking, anonymized public listings, aggregated rating distributions, and an automatic post-journey feedback prompt.

### 2. Administrative Review Moderation
Administrators can inspect all submitted flight reviews and hide or restore individual reviews (`POST /api/admin/reviews/{id}/hide/` and `/restore/`) via the `/admin/reviews` moderation view without removing underlying audit records.

### 3. Transactional Email Outbox & Lifecycle Notifications
A dedicated `notifications` app dispatches multipart HTML and plain-text emails for booking confirmations, payment failures, booking cancellations, flight delays, and flight cancellations. Deliveries use database `idempotency_key` constraints, `transaction.on_commit()` Celery scheduling, and periodic Celery Beat recovery (`recover_pending_notifications`).

### 4. Meaningful Flight Status Alerts
Live AirLabs updates and administrator edits trigger email alerts to passengers with `CONFIRMED` bookings only on `CANCELLED` transitions, `DELAYED` transitions, or departure shifts of at least 15 minutes, while suppressing duplicate or `DEMO`/stale-cache alerts and showing status alert banners on flight and booking pages.

### 5. Admin Email Audit & Manual Retry
Administrators can search and filter platform email notification logs at `/admin/notifications` (`GET /api/admin/notifications/`), inspect sanitized delivery error details, and manually retry `FAILED` dispatches.

### 6. Concurrency-Safe Seat Locking & 15-Minute Hold Expiration
Booking creation reserves seats inside `transaction.atomic()` using `select_for_update()`, server-side unit price snapshots, and atomic one-time `seats_restored` guards, paired with a scheduled 15-minute Celery task (`expire_unpaid_booking`) that cancels unpaid holds and restores seats automatically.

### 7. Cookie-Based JWT Rotation & CSRF Protection
Short-lived access JWTs stay in React memory while refresh tokens are stored in `HttpOnly` cookies with token rotation and blacklisting on refresh and logout (`/api/auth/token/refresh/`, `/api/auth/logout/`), reinforced by CSRF validation (`/api/auth/csrf/`).

### 8. Redis-Backed API Rate Limiting
Non-admin traffic is protected with Redis-backed DRF throttling across sensitive routes (`10/minute` login, `15/hour` registration, `60/hour` refresh, `15/hour` booking creation/payment/review submission, and `60/minute` flight status and suggestion lookups).

### 9. AirLabs v9 Schedule Import, Stale Caching & Autocomplete
Beyond live flight status lookups, the flights module supports AirLabs schedule ingestion via CLI (`import_airlabs_flights`), admin API (`/api/admin/flights/import-airlabs/`), and search-time auto-sync, backed by Redis fresh/stale caching with explicit `LIVE`, `CACHED`, and `DEMO` source badges plus airport/airline autocomplete suggestions (`/api/flights/suggestions/`).

### 10. Platform Analytics, Simulated Revenue Telemetry & Printable Receipts
The admin dashboard (`/admin/dashboard`) presents ORM-aggregated booking trends, confirmed-only simulated revenue metrics, status distributions, and top routes, while travelers receive multi-method simulated checkout (`CARD`, `UPI`, `NET_BANKING`, `WALLET`), self-service pre-departure cancellation, and print-formatted itinerary receipts.

