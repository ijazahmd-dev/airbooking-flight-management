"""Efficient ORM aggregation services for the AirBooking admin dashboard."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.flights.models import Flight
from apps.flights.services import get_provider_health


def _build_distribution(choices, counts_by_value: dict[str, int]) -> list[dict]:
    return [
        {
            "status": value,
            "label": label,
            "count": counts_by_value.get(value, 0),
        }
        for value, label in choices
    ]


def get_admin_dashboard_stats(*, days: int = 14) -> dict:
    """Compute platform statistics, distributions, trends, and recent activity."""
    now = timezone.now()

    user_agg = User.objects.aggregate(
        total_users=Count("id"),
        pending_users=Count("id", filter=Q(approval_status=User.ApprovalStatus.PENDING)),
        approved_users=Count("id", filter=Q(approval_status=User.ApprovalStatus.APPROVED)),
        rejected_users=Count("id", filter=Q(approval_status=User.ApprovalStatus.REJECTED)),
    )

    flight_agg = Flight.objects.aggregate(
        total_flights=Count("id"),
        upcoming_flights=Count(
            "id",
            filter=Q(departure_time__gte=now)
            & ~Q(flight_status=Flight.FlightStatus.CANCELLED),
        ),
        cancelled_flights=Count(
            "id",
            filter=Q(flight_status=Flight.FlightStatus.CANCELLED),
        ),
    )

    booking_agg = Booking.objects.aggregate(
        total_bookings=Count("id"),
        confirmed_bookings=Count(
            "id",
            filter=Q(booking_status=Booking.BookingStatus.CONFIRMED),
        ),
        pending_payment_bookings=Count(
            "id",
            filter=Q(booking_status=Booking.BookingStatus.PENDING_PAYMENT),
        ),
        cancelled_bookings=Count(
            "id",
            filter=Q(booking_status=Booking.BookingStatus.CANCELLED),
        ),
        failed_bookings=Count(
            "id",
            filter=Q(booking_status=Booking.BookingStatus.FAILED),
        ),
        simulated_booking_revenue=Coalesce(
            Sum("total_amount", filter=Q(booking_status=Booking.BookingStatus.CONFIRMED)),
            Decimal("0.00"),
        ),
    )

    booking_status_counts = {
        Booking.BookingStatus.PENDING_PAYMENT: booking_agg["pending_payment_bookings"],
        Booking.BookingStatus.CONFIRMED: booking_agg["confirmed_bookings"],
        Booking.BookingStatus.FAILED: booking_agg["failed_bookings"],
        Booking.BookingStatus.CANCELLED: booking_agg["cancelled_bookings"],
    }

    payment_rows = Payment.objects.values("payment_status").annotate(count=Count("id"))
    payment_counts = {row["payment_status"]: row["count"] for row in payment_rows}

    flight_rows = Flight.objects.values("flight_status").annotate(count=Count("id"))
    flight_counts = {row["flight_status"]: row["count"] for row in flight_rows}

    # Booking trends over the requested trailing calendar window (UTC date buckets)
    today = timezone.localdate(now)
    start_date = today - timedelta(days=days - 1)
    trend_rows = (
        Booking.objects.filter(created_at__date__gte=start_date)
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(
            bookings=Count("id"),
            confirmed=Count(
                "id",
                filter=Q(booking_status=Booking.BookingStatus.CONFIRMED),
            ),
            simulated_revenue=Coalesce(
                Sum("total_amount", filter=Q(booking_status=Booking.BookingStatus.CONFIRMED)),
                Decimal("0.00"),
            ),
        )
        .order_by("day")
    )
    trend_by_day = {row["day"]: row for row in trend_rows}

    booking_trends = []
    for offset in range(days):
        day = start_date + timedelta(days=offset)
        row = trend_by_day.get(day)
        booking_trends.append(
            {
                "date": day,
                "bookings": row["bookings"] if row else 0,
                "confirmed": row["confirmed"] if row else 0,
                "simulated_revenue": row["simulated_revenue"] if row else Decimal("0.00"),
            }
        )

    top_route_rows = (
        Booking.objects.values("flight__origin_iata", "flight__destination_iata")
        .annotate(
            bookings_count=Count("id"),
            seats_booked=Coalesce(Sum("seats"), 0),
            simulated_revenue=Coalesce(
                Sum("total_amount", filter=Q(booking_status=Booking.BookingStatus.CONFIRMED)),
                Decimal("0.00"),
            ),
        )
        .order_by("-bookings_count", "-seats_booked", "flight__origin_iata")[:5]
    )
    top_routes = [
        {
            "origin_iata": row["flight__origin_iata"],
            "destination_iata": row["flight__destination_iata"],
            "route": f"{row['flight__origin_iata']} → {row['flight__destination_iata']}",
            "bookings_count": row["bookings_count"],
            "seats_booked": row["seats_booked"],
            "simulated_revenue": row["simulated_revenue"],
        }
        for row in top_route_rows
    ]

    recent_bookings = list(
        Booking.objects.select_related("flight", "payment", "user", "review")
        .order_by("-created_at")[:5]
    )
    recent_registrations = list(User.objects.order_by("-date_joined")[:5])
    pending_approvals = list(
        User.objects.filter(approval_status=User.ApprovalStatus.PENDING)
        .order_by("-date_joined")[:5]
    )

    return {
        "trend_days": days,
        "users": user_agg,
        "flights": flight_agg,
        "bookings": booking_agg,
        "booking_status_distribution": _build_distribution(
            Booking.BookingStatus.choices, booking_status_counts
        ),
        "payment_status_distribution": _build_distribution(
            Payment.PaymentStatus.choices, payment_counts
        ),
        "flight_status_distribution": _build_distribution(
            Flight.FlightStatus.choices, flight_counts
        ),
        "booking_trends": booking_trends,
        "top_routes": top_routes,
        "recent_bookings": recent_bookings,
        "recent_registrations": recent_registrations,
        "pending_approvals": pending_approvals,
        "provider_health": get_provider_health(),
    }
