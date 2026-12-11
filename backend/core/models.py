from django.db import models, transaction
from django.utils import timezone


class ExchangeRate(models.Model):
    currency = models.CharField(max_length=3, default="USD")
    ves_per_unit = models.DecimalField(max_digits=18, decimal_places=6)
    effective_date = models.DateField()
    fetched_at = models.DateTimeField()
    source_url = models.URLField()
    source_name = models.CharField(max_length=120, default="Banco Central de Venezuela")
    source_payload = models.JSONField(default=dict, blank=True)
    is_current = models.BooleanField(default=False, db_index=True)

    class Meta:
        ordering = ("-fetched_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("currency", "effective_date", "ves_per_unit"),
                name="uniq_bcv_snapshot",
            )
        ]

    def __str__(self):
        return f"USD/VES {self.ves_per_unit} ({self.effective_date})"

    @classmethod
    def set_current(cls, rate_obj):
        """Atomically mark one rate as current and clear previous ones."""
        with transaction.atomic():
            cls.objects.filter(currency=rate_obj.currency, is_current=True).exclude(
                pk=rate_obj.pk
            ).update(is_current=False)
            if not rate_obj.is_current:
                rate_obj.is_current = True
                rate_obj.save(update_fields=["is_current"])


class IntegrationLog(models.Model):
    service = models.CharField(max_length=80)
    success = models.BooleanField(default=False)
    message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
