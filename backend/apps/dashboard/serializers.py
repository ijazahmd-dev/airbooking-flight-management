"""Serializers for admin dashboard statistics and analytics."""

from rest_framework import serializers

from apps.accounts.serializers import AdminUserSerializer
from apps.bookings.serializers import BookingSerializer


class DashboardQuerySerializer(serializers.Serializer):
    """Validates optional time-window query parameter for trend analytics."""

    days = serializers.IntegerField(required=False, min_value=1, max_value=90, default=14)


class UserStatsSerializer(serializers.Serializer):
    total_users = serializers.IntegerField()
    pending_users = serializers.IntegerField()
    approved_users = serializers.IntegerField()
    rejected_users = serializers.IntegerField()


class FlightStatsSerializer(serializers.Serializer):
    total_flights = serializers.IntegerField()
    upcoming_flights = serializers.IntegerField()
    cancelled_flights = serializers.IntegerField()


class BookingStatsSerializer(serializers.Serializer):
    total_bookings = serializers.IntegerField()
    confirmed_bookings = serializers.IntegerField()
    pending_payment_bookings = serializers.IntegerField()
    cancelled_bookings = serializers.IntegerField()
    failed_bookings = serializers.IntegerField()
    simulated_booking_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class StatusDistributionItemSerializer(serializers.Serializer):
    status = serializers.CharField()
    label = serializers.CharField()
    count = serializers.IntegerField()


class BookingTrendPointSerializer(serializers.Serializer):
    date = serializers.DateField()
    bookings = serializers.IntegerField()
    confirmed = serializers.IntegerField()
    simulated_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class TopRouteItemSerializer(serializers.Serializer):
    origin_iata = serializers.CharField()
    destination_iata = serializers.CharField()
    route = serializers.CharField()
    bookings_count = serializers.IntegerField()
    seats_booked = serializers.IntegerField()
    simulated_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)


class ProviderHealthSerializer(serializers.Serializer):
    provider = serializers.CharField()
    enabled = serializers.BooleanField()
    last_request_succeeded = serializers.BooleanField(allow_null=True)
    last_successful_sync = serializers.DateTimeField(allow_null=True)
    last_error = serializers.CharField(allow_null=True)
    synced_flights_count = serializers.IntegerField()


class AdminDashboardStatsSerializer(serializers.Serializer):
    trend_days = serializers.IntegerField()
    users = UserStatsSerializer()
    flights = FlightStatsSerializer()
    bookings = BookingStatsSerializer()
    booking_status_distribution = StatusDistributionItemSerializer(many=True)
    payment_status_distribution = StatusDistributionItemSerializer(many=True)
    flight_status_distribution = StatusDistributionItemSerializer(many=True)
    booking_trends = BookingTrendPointSerializer(many=True)
    top_routes = TopRouteItemSerializer(many=True)
    recent_bookings = BookingSerializer(many=True)
    recent_registrations = AdminUserSerializer(many=True)
    pending_approvals = AdminUserSerializer(many=True)
    provider_health = ProviderHealthSerializer()

