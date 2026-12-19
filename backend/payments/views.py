from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from django.http import FileResponse, Http404
from django.conf import settings
from rest_framework import generics, viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import UserRateThrottle
from accounts.permissions import IsSeller, IsOwnerOrSeller
from .serializers import PaymentProofSerializer, PaymentSerializer, PaymentMethodConfigSerializer
from .models import Payment, PaymentProof, PaymentMethodConfig
from sales.models import Order, OrderStatusHistory
from inventory.services import confirm_sale, release_reservations
from notifications.services import enqueue_email
import logging

logger = logging.getLogger("payments")


class PaymentProofThrottle(UserRateThrottle):
    scope = "payment_proof"


class PaymentProofCreateView(generics.CreateAPIView):
    """Subida de comprobante: solo autenticados; la propiedad del pedido se valida en el serializer."""
    serializer_class = PaymentProofSerializer
    throttle_classes = [PaymentProofThrottle]
    permission_classes = [IsAuthenticated]


class PrivateProofView(APIView):
    """Sirve el archivo del comprobante (storage privado) a dueño o staff."""
    permission_classes = [IsAuthenticated]

    def get(self, request, proof_id):
        proof = (
            PaymentProof.objects.select_related("payment__order")
            .filter(pk=proof_id)
            .first()
        )
        if not proof:
            raise Http404
        order = proof.payment.order
        role = getattr(request.user, "role", None)
        is_staff_user = role in ("SELLER", "ADMIN") or getattr(
            request.user, "is_superuser", False
        )
        if not is_staff_user and order.customer_id != request.user.id:
            raise PermissionDenied("No tienes permiso para ver este comprobante.")

        if not proof.file or not proof.file.name:
            raise Http404("Comprobante sin archivo asociado.")
        if not proof.file.storage.exists(proof.file.name):
            logger.error("Archivo de comprobante ausente en disco: %s", proof.file.name)
            raise Http404(
                "El archivo del comprobante no está disponible. "
                "Pida al cliente que lo vuelva a subir."
            )

        name = (proof.original_filename or proof.file.name or "").lower()
        content_type = "application/octet-stream"
        if name.endswith((".jpg", ".jpeg")):
            content_type = "image/jpeg"
        elif name.endswith(".png"):
            content_type = "image/png"
        elif name.endswith(".gif"):
            content_type = "image/gif"
        elif name.endswith(".webp"):
            content_type = "image/webp"
        elif name.endswith(".pdf"):
            content_type = "application/pdf"

        fh = proof.file.open("rb")
        resp = FileResponse(fh, as_attachment=False, content_type=content_type)
        disp_name = proof.original_filename or proof.file.name.split("/")[-1]
        resp["Content-Disposition"] = f'inline; filename="{disp_name}"'
        return resp


class SellerPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsSeller]
    queryset = Payment.objects.select_related(
        "order", "order__customer"
    ).prefetch_related("proofs", "order__items")

    def get_queryset(self):
        if self.request.user.role not in ("SELLER", "ADMIN"):
            return Payment.objects.none()
        return super().get_queryset()

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        if request.user.role not in ("SELLER", "ADMIN"):
            raise PermissionDenied
        with transaction.atomic():
            payment = (
                Payment.objects.select_for_update()
                .select_related("order")
                .get(pk=pk)
            )
            order = Order.objects.select_for_update().get(pk=payment.order_id)
            if payment.status != "UNDER_REVIEW" or order.status != "UNDER_REVIEW":
                raise ValidationError("El pago no está pendiente de revisión.")

            # Validate and deduct stock atomically
            confirm_sale(order=order, actor=request.user)

            payment.status = "APPROVED"
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.review_note = request.data.get("note", "")
            payment.save()

            order.transition_to(
                Order.Status.PAID,
                actor=request.user,
                note="Pago aprobado y stock descontado.",
            )
            order.paid_at = timezone.now()
            order.save(update_fields=["paid_at", "updated_at"])

            transaction.on_commit(
                lambda: enqueue_email(
                    "CUSTOMER_PAYMENT_APPROVED", {"order_id": order.pk}
                )
            )
            logger.info("Payment approved payment=%s order=%s", payment.pk, order.pk)
        return Response({"status": payment.status, "order_status": order.status})

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        if request.user.role not in ("SELLER", "ADMIN"):
            raise PermissionDenied
        with transaction.atomic():
            payment = Payment.objects.select_for_update().get(pk=pk)
            order = Order.objects.select_for_update().get(pk=payment.order_id)
            if payment.status != "UNDER_REVIEW":
                raise ValidationError("Pago no está en revisión.")

            payment.status = "REJECTED"
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.review_note = request.data.get("note", "")
            payment.save()

            # Give a short new window to re-submit proof
            retry_hours = getattr(settings, "PAYMENT_REJECT_RETRY_HOURS", 2)
            order.status = Order.Status.PAYMENT_REJECTED
            order.proof_deadline = timezone.now() + timedelta(hours=retry_hours)
            order.save(update_fields=["status", "proof_deadline", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                old_status=Order.Status.UNDER_REVIEW,
                new_status=order.status,
                actor=request.user,
                note=f"Pago rechazado. Nuevo plazo de {retry_hours}h para reintentar. {payment.review_note}",
            )

            # Reservations stay active during the short retry window
            transaction.on_commit(
                lambda: enqueue_email(
                    "CUSTOMER_PAYMENT_REJECTED",
                    {"order_id": order.pk, "note": payment.review_note},
                )
            )
            logger.info("Payment rejected payment=%s order=%s", payment.pk, order.pk)
        return Response({"status": payment.status, "order_status": order.status})



from rest_framework import parsers
from rest_framework.permissions import AllowAny


class PaymentMethodConfigViewSet(viewsets.ModelViewSet):
    """
    GET público (solo activos) para checkout.
    CRUD completo para seller/admin.
    """
    serializer_class = PaymentMethodConfigSerializer
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]
    filterset_fields = ("method_type", "currency", "is_active")
    search_fields = ("label", "account_number", "account_holder")

    def get_queryset(self):
        qs = PaymentMethodConfig.objects.all()
        user = self.request.user
        is_staff = (
            user.is_authenticated
            and (
                getattr(user, "role", None) in ("SELLER", "ADMIN")
                or getattr(user, "is_staff", False)
                or getattr(user, "is_superuser", False)
            )
        )
        if self.action in ("list", "retrieve") and not is_staff:
            qs = qs.filter(is_active=True)
        currency = self.request.query_params.get("currency")
        if currency in ("USD", "VES"):
            qs = qs.filter(currency=currency)
        return qs.order_by("sort_order", "method_type")

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated(), IsSeller()]

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["request"] = self.request
        return ctx
