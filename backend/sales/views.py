from rest_framework import viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework.throttling import UserRateThrottle
from accounts.permissions import IsSeller, IsOwnerOrSeller
from .models import Order
from .serializers import OrderSerializer
from .services import checkout, cancel_order
import logging

logger = logging.getLogger("sales")


class CheckoutThrottle(UserRateThrottle):
    scope = "checkout"


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = []  # only checkout action is throttled

    def get_queryset(self):
        return (
            Order.objects.filter(customer=self.request.user)
            .prefetch_related("items", "status_history")
            .select_related("exchange_rate")
        )

    @action(detail=False, methods=["post"], throttle_classes=[CheckoutThrottle])
    def checkout(self, request):
        idempotency_key = request.headers.get("Idempotency-Key") or request.data.get(
            "idempotency_key"
        )
        try:
            order = checkout(
                user=request.user,
                currency=request.data.get("currency", "USD"),
                delivery_method=request.data.get("delivery_method", "PICKUP"),
                address_id=request.data.get("address_id"),
                delivery_address=request.data.get("delivery_address")
                or request.data.get("address"),
                idempotency_key=idempotency_key,
            )
        except ValidationError:
            raise
        except Exception as e:
            # Django ValidationError → mensaje legible
            from django.core.exceptions import ValidationError as DjangoValidationError
            if isinstance(e, DjangoValidationError):
                msg = e.messages[0] if getattr(e, "messages", None) else str(e)
                raise ValidationError(msg)
            raise ValidationError(str(e))
        return Response(OrderSerializer(order).data, status=201)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.customer_id != request.user.id and request.user.role not in (
            "SELLER",
            "ADMIN",
        ):
            raise ValidationError("No tienes permiso para cancelar este pedido.")
        try:
            order = cancel_order(
                order=order,
                actor=request.user,
                note=request.data.get("note", "Cancelado por el usuario"),
            )
        except Exception as e:
            raise ValidationError(str(e))
        return Response(OrderSerializer(order).data)


class SellerOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        if self.request.user.role not in ("SELLER", "ADMIN"):
            return Order.objects.none()
        return Order.objects.all().prefetch_related("items", "status_history")

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        from django.utils import timezone
        from django.utils.dateparse import parse_datetime

        order = self.get_object()
        new = request.data.get("status")
        allowed = {
            "PREPARING",
            "READY_PICKUP",
            "SHIPPED",
            "COMPLETED",
            "CANCELLED",
        }
        if new not in allowed:
            raise ValidationError("Estado no permitido para esta acción.")
        try:
            if new == "CANCELLED":
                order = cancel_order(
                    order=order,
                    actor=request.user,
                    note=request.data.get("note", "Cancelado por vendedor"),
                )
            else:
                extra = {}
                note = request.data.get("note", "") or ""

                if new == "SHIPPED":
                    if order.delivery_method != Order.Delivery.SHIPPING:
                        raise ValidationError(
                            "Solo los pedidos con envío por paquetería pueden marcarse como despachados."
                        )
                    tracking = (request.data.get("tracking_number") or "").strip()
                    if not tracking:
                        raise ValidationError(
                            "Debes indicar el número de guía del paquete."
                        )
                    extra["tracking_number"] = tracking
                    if not note:
                        note = f"Guía: {tracking}"

                if new == "READY_PICKUP":
                    if order.delivery_method != Order.Delivery.PICKUP:
                        raise ValidationError(
                            "Solo los pedidos de retiro en tienda pueden marcarse listos para retirar."
                        )

                if new == "COMPLETED":
                    if order.delivery_method == Order.Delivery.PICKUP:
                        raw = request.data.get("picked_up_at")
                        if raw:
                            dt = parse_datetime(str(raw))
                            if dt is None:
                                raise ValidationError(
                                    "Fecha/hora de retiro no válida."
                                )
                            extra["picked_up_at"] = dt
                        else:
                            extra["picked_up_at"] = timezone.now()
                        if not note:
                            note = "Retirado en tienda"
                    elif order.delivery_method == Order.Delivery.SHIPPING:
                        if order.status != Order.Status.SHIPPED and not order.tracking_number:
                            # permitir completar solo tras despacho o si ya hay guía
                            pass

                order.transition_to(
                    new, actor=request.user, note=note, **extra
                )
        except Exception as e:
            raise ValidationError(str(e))
        return Response(OrderSerializer(order).data)
