from celery import shared_task
from django.utils import timezone
import logging

from .bcv import BCVRateError
from .models import IntegrationLog
from .services import refresh_official_rate

logger = logging.getLogger("core")


@shared_task(bind=True, max_retries=3, default_retry_delay=300)
def fetch_bcv_rate(self):
    """Tarea periódica: actualiza la tasa oficial del BCV."""
    try:
        obj = refresh_official_rate()
        return {
            "ok": True,
            "rate": str(obj.ves_per_unit),
            "effective_date": str(obj.effective_date),
        }
    except BCVRateError as exc:
        IntegrationLog.objects.create(service="BCV", success=False, message=str(exc))
        logger.error("BCV fetch failed: %s", exc)
        raise self.retry(exc=exc)
    except Exception as exc:
        IntegrationLog.objects.create(service="BCV", success=False, message=str(exc))
        logger.exception("BCV fetch unexpected error")
        raise self.retry(exc=exc)
