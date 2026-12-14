from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from .bcv import BCVRateError
from .services import ensure_current_rate, get_current_rate, refresh_official_rate


class CurrentRateView(APIView):
    # Público y cacheable: no aplicar throttle global (evita 429 en catálogo)
    throttle_classes = []
    """
    GET  → tasa vigente (DB; si no hay, consulta BCV oficial).
    POST → fuerza refresco desde BCV (staff/seller vía JWT opcional; abierto con throttle implícito de red).
    """

    permission_classes = []
    authentication_classes = []

    def get(self, request):
        force = request.query_params.get("refresh") in ("1", "true", "yes")
        try:
            rate = ensure_current_rate(force_refresh=force)
        except BCVRateError as exc:
            existing = get_current_rate()
            if existing:
                # Si el BCV falla pero hay tasa previa, devolverla con advertencia
                return Response(
                    {
                        "currency": "USD",
                        "ves_per_unit": str(existing.ves_per_unit),
                        "effective_date": existing.effective_date,
                        "fetched_at": existing.fetched_at,
                        "source_name": existing.source_name,
                        "is_current": existing.is_current,
                        "warning": f"No se pudo refrescar del BCV: {exc}",
                    }
                )
            return Response(
                {
                    "detail": (
                        "No hay tasa BCV disponible y no se pudo consultar el sitio oficial. "
                        f"Detalle: {exc}"
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception as exc:
            return Response(
                {"detail": f"Error al obtener tasa BCV: {exc}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "currency": "USD",
                "ves_per_unit": str(rate.ves_per_unit),
                "effective_date": rate.effective_date,
                "fetched_at": rate.fetched_at,
                "source_name": rate.source_name,
                "is_current": rate.is_current,
            }
        )

    def post(self, request):
        try:
            rate = refresh_official_rate()
        except BCVRateError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        return Response(
            {
                "currency": "USD",
                "ves_per_unit": str(rate.ves_per_unit),
                "effective_date": rate.effective_date,
                "fetched_at": rate.fetched_at,
                "source_name": rate.source_name,
                "is_current": rate.is_current,
            },
            status=status.HTTP_200_OK,
        )
