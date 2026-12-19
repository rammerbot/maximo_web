from django.db import models
from django.conf import settings
from catalog.models import Product
from core.models import ExchangeRate


class Order(models.Model):
    class Status(models.TextChoices):
        AWAITING_PROOF = "AWAITING_PROOF", "Pendiente de comprobante"
        UNDER_REVIEW = "UNDER_REVIEW", "Pago en revisión"
        PAYMENT_REJECTED = "PAYMENT_REJECTED", "Pago rechazado"
        PAID = "PAID", "Pagado"
        PREPARING = "PREPARING", "En preparación"
        READY_PICKUP = "READY_PICKUP", "Listo para retirar"
        SHIPPED = "SHIPPED", "Despachado"
        COMPLETED = "COMPLETED", "Entregado"
        CANCELLED = "CANCELLED", "Cancelado"

    class Currency(models.TextChoices):
        USD = "USD", "USD"
        VES = "VES", "VES"

    class Delivery(models.TextChoices):
        SHIPPING = "SHIPPING", "Envío"
        PICKUP = "PICKUP", "Retiro en tienda"

    # Allowed transitions (state machine)
    ALLOWED_TRANSITIONS = {
        Status.AWAITING_PROOF: {Status.UNDER_REVIEW, Status.CANCELLED},
        Status.UNDER_REVIEW: {Status.PAID, Status.PAYMENT_REJECTED, Status.CANCELLED},
        Status.PAYMENT_REJECTED: {Status.UNDER_REVIEW, Status.CANCELLED},
        Status.PAID: {Status.PREPARING, Status.CANCELLED},
        Status.PREPARING: {Status.READY_PICKUP, Status.SHIPPED, Status.CANCELLED},
        Status.READY_PICKUP: {Status.COMPLETED, Status.CANCELLED},
        Status.SHIPPED: {Status.COMPLETED, Status.CANCELLED},
        Status.COMPLETED: set(),
        Status.CANCELLED: set(),
    }

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.AWAITING_PROOF, db_index=True
    )
    currency = models.CharField(max_length=3, choices=Currency.choices)
    delivery_method = models.CharField(max_length=10, choices=Delivery.choices)
    delivery_address = models.TextField(blank=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2)
    total = models.DecimalField(max_digits=14, decimal_places=2)
    exchange_rate = models.ForeignKey(
        ExchangeRate, on_delete=models.PROTECT, null=True, blank=True
    )
    exchange_rate_value = models.DecimalField(
        max_digits=18, decimal_places=6, null=True, blank=True
    )
    exchange_rate_effective_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    proof_deadline = models.DateTimeField(db_index=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    tracking_number = models.CharField(max_length=120, blank=True, help_text="Número de guía (envío)")
    shipped_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True, help_text="Fecha/hora de retiro en tienda")
    notes = models.TextField(blank=True)
    idempotency_key = models.CharField(max_length=64, blank=True, null=True, unique=True)

    class Meta:
        indexes = [
            models.Index(fields=["status", "proof_deadline"]),
            models.Index(fields=["customer", "created_at"]),
        ]
        ordering = ["-created_at"]

    def can_transition_to(self, new_status: str) -> bool:
        allowed = self.ALLOWED_TRANSITIONS.get(self.status, set())
        return new_status in allowed

    def transition_to(self, new_status: str, actor=None, note: str = "", **extra_fields):
        from django.core.exceptions import ValidationError
        from django.utils import timezone
        if not self.can_transition_to(new_status):
            raise ValidationError(
                f"Transición no permitida: {self.status} → {new_status}"
            )
        old = self.status
        self.status = new_status
        update_fields = ["status", "updated_at"]
        for key, value in extra_fields.items():
            if hasattr(self, key):
                setattr(self, key, value)
                update_fields.append(key)
        # Auto timestamps
        if new_status == self.Status.SHIPPED and not self.shipped_at:
            self.shipped_at = timezone.now()
            update_fields.append("shipped_at")
        if new_status == self.Status.COMPLETED and self.delivery_method == self.Delivery.PICKUP and not self.picked_up_at:
            self.picked_up_at = timezone.now()
            update_fields.append("picked_up_at")
        self.save(update_fields=list(dict.fromkeys(update_fields)))
        OrderStatusHistory.objects.create(
            order=self, old_status=old, new_status=new_status, actor=actor, note=note
        )
        return self

    def __str__(self):
        return f"Order #{self.pk} ({self.status})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    sku_snapshot = models.CharField(max_length=50)
    name_snapshot = models.CharField(max_length=180)
    quantity = models.PositiveIntegerField()
    unit_price_snapshot = models.DecimalField(max_digits=14, decimal_places=2)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="status_history"
    )
    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)
    note = models.TextField(blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)
