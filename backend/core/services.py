"""Servicios de tasa BCV / tipo de cambio — solo fuente oficial."""
from __future__ import annotations

import logging

from django.utils import timezone

from .bcv import BCVRateError, get_official_rate
from .models import ExchangeRate, IntegrationLog

logger = logging.getLogger("core")


def get_current_rate() -> ExchangeRate | None:
    rate = (
        ExchangeRate.objects.filter(currency="USD", is_current=True)
        .order_by("-fetched_at")
        .first()
    )
    if rate:
        return rate
    return (
        ExchangeRate.objects.filter(currency="USD").order_by("-fetched_at").first()
    )


def refresh_official_rate() -> ExchangeRate:
    """
    Consulta el BCV, persiste el snapshot y lo marca como vigente.
    No usa valores inventados ni hardcodeados.
    """
    data = get_official_rate()
    obj, created = ExchangeRate.objects.get_or_create(
        currency="USD",
        ves_per_unit=data["rate"],
        effective_date=data["effective_date"],
        defaults={
            "fetched_at": data.get("fetched_at") or timezone.now(),
            "source_url": data.get("source_url") or "https://www.bcv.org.ve/",
            "source_name": "Banco Central de Venezuela",
            "source_payload": {
                "raw_usd": data.get("raw_usd"),
                "provider": "official",
            },
            "is_current": False,
        },
    )
    if not created:
        obj.fetched_at = data.get("fetched_at") or timezone.now()
        obj.source_url = data.get("source_url") or obj.source_url
        obj.source_name = "Banco Central de Venezuela"
        obj.source_payload = {
            "raw_usd": data.get("raw_usd"),
            "provider": "official",
        }
        obj.save(
            update_fields=[
                "fetched_at",
                "source_url",
                "source_name",
                "source_payload",
            ]
        )
    ExchangeRate.set_current(obj)
    IntegrationLog.objects.create(
        service="BCV",
        success=True,
        message=f"Tasa {obj.ves_per_unit} vigencia {obj.effective_date} created={created}",
    )
    logger.info(
        "BCV official rate ok rate=%s date=%s created=%s",
        obj.ves_per_unit,
        obj.effective_date,
        created,
    )
    return obj


def ensure_current_rate(*, force_refresh: bool = False) -> ExchangeRate:
    """
    Devuelve tasa vigente del BCV.

    - force_refresh=True → siempre consulta BCV.
    - Si no hay tasa en DB → consulta BCV obligatoriamente.
    - Nunca inventa ni hardcodea valores.
    """
    if force_refresh:
        return refresh_official_rate()

    rate = get_current_rate()
    if rate:
        if not rate.is_current:
            ExchangeRate.set_current(rate)
            rate.refresh_from_db()
        return rate

    # Sin tasa en base: obligar consulta oficial
    return refresh_official_rate()
