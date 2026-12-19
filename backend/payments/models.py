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



def payment_qr_upload_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "png"
    return f"payment_methods/qr/{instance.method_type}_{instance.currency}_{uuid.uuid4().hex[:8]}.{ext}"


class PaymentMethodConfig(models.Model):
    """Datos de cuenta/pago gestionados por el admin (no hardcode en el front)."""

    class MethodType(models.TextChoices):
        PAGO_MOVIL = "PAGO_MOVIL", "Pago móvil"
        TRANSFERENCIA = "TRANSFERENCIA", "Transferencia bancaria"
        ZELLE = "ZELLE", "Zelle"
        BINANCE = "BINANCE", "Binance (USDT)"

    class Currency(models.TextChoices):
        USD = "USD", "USD"
        VES = "VES", "VES"

    method_type = models.CharField(max_length=20, choices=MethodType.choices, db_index=True)
    currency = models.CharField(max_length=3, choices=Currency.choices, db_index=True)
    label = models.CharField(max_length=120, help_text="Nombre visible para el cliente")
    is_active = models.BooleanField(default=True, db_index=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    # Datos de cuenta
    bank_name = models.CharField(max_length=120, blank=True)
    account_number = models.CharField(max_length=80, blank=True, help_text="Cuenta, teléfono o wallet")
    account_holder = models.CharField(max_length=180, blank=True)
    document_id = models.CharField(max_length=40, blank=True, help_text="Cédula / RIF")
    phone = models.CharField(max_length=40, blank=True)
    email = models.EmailField(blank=True)
    extra_instructions = models.TextField(
        blank=True,
        help_text="Instrucciones adicionales (red Binance, notas, etc.)",
    )
    reference_hint = models.CharField(
        max_length=200,
        blank=True,
        default="Número de referencia de la transacción",
    )
    qr_image = models.ImageField(
        upload_to=payment_qr_upload_path,
        blank=True,
        null=True,
        help_text="Código QR para facilitar el pago",
    )
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "method_type", "currency"]
        unique_together = [("method_type", "currency")]
        verbose_name = "Método de pago"
        verbose_name_plural = "Métodos de pago"

    def __str__(self):
        return f"{self.get_method_type_display()} ({self.currency})"

    def instruction_lines(self):
        lines = []
        if self.bank_name:
            lines.append(f"Banco / red: {self.bank_name}")
        if self.account_number:
            lines.append(f"Cuenta / wallet / teléfono: {self.account_number}")
        if self.account_holder:
            lines.append(f"A nombre de: {self.account_holder}")
        if self.document_id:
            lines.append(f"Cédula / RIF: {self.document_id}")
        if self.phone:
            lines.append(f"Teléfono: {self.phone}")
        if self.email:
            lines.append(f"Correo: {self.email}")
        if self.extra_instructions:
            for part in self.extra_instructions.strip().splitlines():
                part = part.strip()
                if part:
                    lines.append(part)
        return lines
