from celery import shared_task
from django.utils import timezone
from django.db import transaction
from .models import Order, OrderStatusHistory
from inventory.services import release_reservations
import logging

logger = logging.getLogger("sales")


@shared_task
def expire_unpaid_orders():
    now = timezone.now()
    count = 0
    with transaction.atomic():
        # AWAITING_PROOF past deadline
        orders = list(
            Order.objects.select_for_update().filter(
                status=Order.Status.AWAITING_PROOF, proof_deadline__lte=now
            )
        )
        # Also PAYMENT_REJECTED past its extended deadline (reuse proof_deadline)
        rejected = list(
            Order.objects.select_for_update().filter(
                status=Order.Status.PAYMENT_REJECTED, proof_deadline__lte=now
            )
        )
        for order in orders + rejected:
            release_reservations(order=order, reason="Venció plazo de comprobante")
            old = order.status
            order.status = Order.Status.CANCELLED
            order.cancelled_at = now
            order.save(update_fields=["status", "cancelled_at", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                old_status=old,
                new_status=order.status,
                note="Venció plazo; reserva liberada automáticamente.",
            )
            count += 1
            logger.info("Expired order=%s previous_status=%s", order.pk, old)
    return {"expired": count}
