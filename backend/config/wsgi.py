"""
WSGI config for AirBooking project.
"""

import os

from django.core.wsgi import get_wsgi_application

django_env = os.environ.get("DJANGO_ENV", "development")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", f"config.settings.{django_env}")

application = get_wsgi_application()

