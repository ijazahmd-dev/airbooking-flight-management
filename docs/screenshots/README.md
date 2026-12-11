# AirBooking Screenshots Guide

Organize final UI screenshots for assignment submission inside this directory (`docs/screenshots/`).

## Recommended Captures

1. `01-login-register.png` — Public registration and sign-in pages (showing pending/rejected status flows).
2. `02-flight-search.png` — Public flight search and results view (`/`).
3. `03-flight-details-status.png` — Flight details with AirLabs / local fallback status indicator (`/flights/:id`).
4. `04-booking-checkout-payment.png` — Seat selection and simulated payment checkout (`/flights/:id/book`, `/bookings/:id/payment`).
5. `05-booking-confirmation-my-trips.png` — Confirmed booking and My Trips listing with filters and cancellation dialog (`/my-trips`).
6. `06-admin-dashboard.png` — Administrator dashboard with KPIs, booking trends, status distributions, and AirLabs provider health (`/admin/dashboard`).
7. `07-admin-user-approvals.png` — Pending user approval queue and user management (`/admin/users`).
8. `08-admin-flights-bookings.png` — Flight management and booking management tables (`/admin/flights`, `/admin/bookings`).
9. `09-swagger-openapi.png` — Swagger/OpenAPI documentation (`/api/docs/`).

*(Automated `firefox --headless --screenshot` snaps immediately during client-side session hydration and Swagger schema loading; capture these interactively in a full browser session once sample flights and bookings are seeded.)*

