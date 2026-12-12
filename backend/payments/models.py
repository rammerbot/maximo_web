from django.db import models
from django.conf import settings
from django.core.files.storage import FileSystemStorage
from sales.models import Order
import uuid


def private_proof_storage():
    """Archivos de comprobante fuera del MEDIA público."""
    return FileSystemStorage(
        location=str(settings.PRIVATE_MEDIA_ROOT),
        base_url=None,
    )


class Payment(models.Model):
    class Status(models.TextChoices):
        UNDER_REVIEW = "UNDER_REVIEW", "En revisión"
        APPROVED = "APPROVED", "Aprobado"
        REJECTED = "REJECTED", "Rechazado"

    order = models.OneToOneField(
        Order, on_delete=models.PROTECT, related_name="payment"
    )
    bank = models.CharField(max_length=100)
    reference = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=(("USD", "USD"), ("VES", "VES")))
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.UNDER_REVIEW, db_index=True
    )
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(blank=True)


def proof_upload_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    safe_name = f"{uuid.uuid4().hex}.{ext}"
    return f"payment_proofs/order_{instance.payment.order_id}/{safe_name}"


class PaymentProof(models.Model):
    payment = models.ForeignKey(
        Payment, on_delete=models.CASCADE, related_name="proofs"
    )
    file = models.FileField(
        upload_to=proof_upload_path,
        storage=private_proof_storage,
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)
    original_filename = models.CharField(max_length=255, blank=True)
