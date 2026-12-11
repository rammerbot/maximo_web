"""
Consulta de la tasa oficial USD/VES del Banco Central de Venezuela.
https://www.bcv.org.ve/
"""
from __future__ import annotations

import logging
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

import requests
from bs4 import BeautifulSoup
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger("core.bcv")


class BCVRateError(Exception):
    """No se pudo obtener o validar la tasa oficial del BCV."""


_MONTHS_ES = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "setiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}


def _parse_ves_number(raw: str) -> Decimal:
    """
    Formato BCV típico: '938,40370000' (coma decimal, puntos de miles opcionales).
    """
    s = raw.strip().replace(" ", "")
    if not s:
        raise BCVRateError("Valor numérico vacío.")
    if "," in s and "." in s:
        # miles con punto, decimales con coma
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        rate = Decimal(s)
    except InvalidOperation as exc:
        raise BCVRateError(f"Formato numérico no reconocido: {raw!r}") from exc
    if rate <= 0:
        raise BCVRateError(f"Tasa no válida: {rate}")
    return rate


def _parse_fecha_valor(html_text: str) -> date:
    """
    Extrae 'Fecha Valor: Jueves, 10 Diciembre  2026' del HTML del BCV.
    """
    # Normalizar espacios
    text = re.sub(r"\s+", " ", html_text)

    m = re.search(
        r"Fecha\s*Valor\s*:\s*"
        r"(?:Lunes|Martes|Mi[eé]rcoles|Jueves|Viernes|S[aá]bado|Domingo)\s*,?\s*"
        r"(\d{1,2})\s+([A-Za-zÁÉÍÓÚáéíóú]+)\s+(\d{4})",
        text,
        re.IGNORECASE,
    )
    if m:
        day = int(m.group(1))
        month_name = m.group(2).lower().replace("á", "a").replace("é", "e")
        year = int(m.group(3))
        month = _MONTHS_ES.get(month_name)
        if not month:
            # sin acento
            month = _MONTHS_ES.get(month_name.encode("ascii", "ignore").decode("ascii"))
        if month:
            return date(year, month, day)

    # Fallback ISO-like dd/mm/yyyy cerca de Fecha Valor
    m2 = re.search(
        r"Fecha\s*Valor\s*:\s*.*?(\d{1,2})[/-](\d{1,2})[/-](\d{4})",
        text,
        re.IGNORECASE,
    )
    if m2:
        d, mo, y = int(m2.group(1)), int(m2.group(2)), int(m2.group(3))
        return date(y, mo, d)

    raise BCVRateError(
        "No se encontró la 'Fecha Valor' oficial en el HTML del BCV; "
        "la tasa no se almacenará sin fecha de vigencia."
    )


def fetch_official_usd_rate() -> dict:
    """
    Descarga la página oficial del BCV y devuelve:
      { "rate": Decimal, "effective_date": date, "source_url": str, "raw_usd": str }
    """
    url = getattr(settings, "BCV_OFFICIAL_URL", "https://www.bcv.org.ve/")
    timeout = int(getattr(settings, "BCV_HTTP_TIMEOUT", 25))
    verify = bool(getattr(settings, "BCV_SSL_VERIFY", True))
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; InversionesMaximiliano/1.0; +https://maximiliano2024.com)",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "es-VE,es;q=0.9",
    }

    try:
        response = requests.get(url, timeout=timeout, headers=headers, verify=verify)
        response.raise_for_status()
    except requests.exceptions.SSLError as exc:
        # Certificado del BCV a veces falla en entornos Linux; reintento controlado
        if verify:
            logger.warning("BCV SSL verify falló; reintentando sin verificación TLS: %s", exc)
            try:
                response = requests.get(
                    url, timeout=timeout, headers=headers, verify=False
                )
                response.raise_for_status()
            except requests.RequestException as exc2:
                raise BCVRateError(f"No se pudo consultar BCV (SSL): {exc2}") from exc2
        else:
            raise BCVRateError(f"No se pudo consultar BCV (SSL): {exc}") from exc
    except requests.RequestException as exc:
        raise BCVRateError(f"No se pudo consultar BCV: {exc}") from exc

    soup = BeautifulSoup(response.text, "html.parser")
    dolar = soup.select_one("#dolar")
    if not dolar:
        raise BCVRateError("No se encontró el bloque #dolar en la página del BCV.")

    strong = dolar.select_one("strong")
    raw = strong.get_text(strip=True) if strong else dolar.get_text(" ", strip=True)
    # Extraer primer número del bloque
    mnum = re.search(r"\d{1,3}(?:\.\d{3})*,\d{2,}|\d+,\d{2,}|\d+\.\d{2,}", raw)
    if not mnum:
        raise BCVRateError(f"No se encontró número de tasa en #dolar: {raw!r}")

    rate = _parse_ves_number(mnum.group(0))
    effective_date = _parse_fecha_valor(response.text)

    return {
        "rate": rate,
        "effective_date": effective_date,
        "source_url": url,
        "raw_usd": mnum.group(0),
        "fetched_at": timezone.now(),
    }


def get_official_rate() -> dict:
    """Alias explícito: solo fuente oficial BCV."""
    provider = getattr(settings, "BCV_RATE_PROVIDER", "official")
    if provider not in ("official", "bcv"):
        raise BCVRateError(
            f"BCV_RATE_PROVIDER={provider!r} no está habilitado para tasa oficial. "
            "Configure BCV_RATE_PROVIDER=official."
        )
    return fetch_official_usd_rate()
