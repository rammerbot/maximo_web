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
                order.transition_to(
                    new, actor=request.user, note=request.data.get("note", "")
                )
        except Exception as e:
            raise ValidationError(str(e))
        return Response(OrderSerializer(order).data)
