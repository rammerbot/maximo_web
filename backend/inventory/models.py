from django.db import models
from catalog.models import Product


class Stock(models.Model):
    product = models.OneToOneField(
        Product, on_delete=models.CASCADE, related_name="stock"
    )
    quantity = models.PositiveIntegerField(default=0)
    reserved_quantity = models.PositiveIntegerField(default=0)  # materializado
    minimum_quantity = models.PositiveIntegerField(default=0)
    version = models.PositiveIntegerField(default=0)  # optimistic locking
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def available_quantity(self):
        return max(0, self.quantity - self.reserved_quantity)

    def __str__(self):
        return f"Stock {self.product_id}: {self.quantity} (res: {self.reserved_quantity})"


class StockReservation(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, related_name="reservations"
    )
    order = models.ForeignKey(
        "sales.Order", on_delete=models.CASCADE, related_name="reservations"
    )
    quantity = models.PositiveIntegerField()
    expires_at = models.DateTimeField(db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["is_active", "expires_at"]),
            models.Index(fields=["product", "is_active"]),
        ]


class StockMovement(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, related_name="movements"
    )
    quantity_delta = models.IntegerField()
    reason = models.CharField(max_length=160)
    reference = models.CharField(max_length=80, blank=True)
    actor = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)


class StockAdjustment(models.Model):
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    delta = models.IntegerField()
    reason = models.TextField()
    created_by = models.ForeignKey("accounts.User", on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)
