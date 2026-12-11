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
from rest_framework.throttling import UserRateThrottle
from accounts.permissions import IsSeller, IsOwnerOrSeller
from .serializers import PaymentProofSerializer, PaymentSerializer
from .models import Payment, PaymentProof
from sales.models import Order, OrderStatusHistory
from inventory.services import confirm_sale, release_reservations
from notifications.services import enqueue_email
import logging

logger = logging.getLogger("payments")


class PaymentProofThrottle(UserRateThrottle):
    scope = "payment_proof"


class PaymentProofCreateView(generics.CreateAPIView):
    serializer_class = PaymentProofSerializer
    throttle_classes = [PaymentProofThrottle]
    permission_classes = [IsOwnerOrSeller]  # will be checked via order ownership in serializer


class PrivateProofView(APIView):
    permission_classes = [IsOwnerOrSeller]

    def get(self, request, proof_id):
        proof = (
            PaymentProof.objects.select_related("payment__order")
            .filter(pk=proof_id)
            .first()
        )
        if not proof:
            raise Http404
        order = proof.payment.order
        if (
            request.user.role not in ("SELLER", "ADMIN")
            and order.customer_id != request.user.id
        ):
            raise PermissionDenied
        return FileResponse(
            proof.file.open("rb"),
            as_attachment=True,
            filename=proof.original_filename or proof.file.name.split("/")[-1],
        )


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
