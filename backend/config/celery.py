import os

from celery import Celery

django_env = os.environ.get("DJANGO_ENV", "development")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", f"config.settings.{django_env}")

app = Celery("airbooking")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

