"""Management command to create or verify an approved admin user for local testing."""

import os

from django.core.management.base import BaseCommand

from apps.accounts.models import User


class Command(BaseCommand):
    help = "Create or update a local administrator account for evaluation."

    def add_arguments(self, parser) -> None:
        parser.add_argument("--email", default=os.environ.get("ADMIN_EMAIL", "admin@airbooking.local"))
        parser.add_argument("--password", default=os.environ.get("ADMIN_PASSWORD", "AdminPass123!"))
        parser.add_argument("--first-name", default="AirBooking")
        parser.add_argument("--last-name", default="Admin")

    def handle(self, *args, **options) -> None:
        email = User.objects.normalize_email(options["email"]).strip().lower()
        password = options["password"]

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "first_name": options["first_name"],
                "last_name": options["last_name"],
                "role": User.Role.ADMIN,
                "approval_status": User.ApprovalStatus.APPROVED,
                "is_staff": True,
                "is_superuser": True,
                "is_active": True,
            },
        )
        if created:
            user.set_password(password)
            user.save(update_fields=["password"])
            self.stdout.write(self.style.SUCCESS(f"Created admin account: {email}"))
        else:
            user.role = User.Role.ADMIN
            user.approval_status = User.ApprovalStatus.APPROVED
            user.is_staff = True
            user.is_superuser = True
            user.is_active = True
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Updated admin account: {email}"))

