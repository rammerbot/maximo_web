from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from accounts.permissions import IsSeller
from .models import Payment, PaymentProof, PaymentMethodConfig
from sales.models import Order, OrderStatusHistory
from notifications.services import enqueue_email


class PaymentProofSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(write_only=True)
    bank = serializers.CharField(write_only=True, max_length=100)
    reference = serializers.CharField(write_only=True, max_length=100)
    amount = serializers.DecimalField(write_only=True, max_digits=14, decimal_places=2)
    currency = serializers.ChoiceField(write_only=True, choices=("USD", "VES"))
    file = serializers.FileField(write_only=True)

    class Meta:
        model = PaymentProof
        fields = (
            "id",
            "order_id",
            "bank",
            "reference",
            "amount",
            "currency",
            "file",
            "uploaded_at",
            "original_filename",
        )
        read_only_fields = ("id", "uploaded_at", "original_filename")

    ALLOWED_PROOF_CONTENT_TYPES = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
    }
    ALLOWED_PROOF_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}

    def validate_file(self, f):
        max_mb = 8
        if f.size > max_mb * 1024 * 1024:
            raise serializers.ValidationError(f"Archivo máximo {max_mb} MB.")
        name = (getattr(f, "name", "") or "").lower()
        ext = "." + name.rsplit(".", 1)[-1] if "." in name else ""
        if ext not in self.ALLOWED_PROOF_EXTENSIONS:
            raise serializers.ValidationError(
                "Formato no permitido. Use JPG, PNG, WEBP o PDF."
            )
        content_type = (getattr(f, "content_type", None) or "").lower()
        if content_type and content_type not in self.ALLOWED_PROOF_CONTENT_TYPES:
            # Algunos clientes envían application/octet-stream; la extensión ya filtró
            if content_type not in ("application/octet-stream", "binary/octet-stream"):
                raise serializers.ValidationError(
                    "Tipo de archivo no permitido."
                )
        return f

    @transaction.atomic
    def create(self, data):
        user = self.context["request"].user
        order = (
            Order.objects.select_for_update()
            .filter(pk=data["order_id"], customer=user)
            .first()
        )
        if not order:
            # Mismo mensaje si no existe o no es del usuario (anti-enumeración IDOR)
            raise serializers.ValidationError("Pedido no encontrado.")
        if order.status not in (
            Order.Status.AWAITING_PROOF,
            Order.Status.PAYMENT_REJECTED,
        ):
            raise serializers.ValidationError(
                "El pedido no admite comprobante en este estado."
            )
        if order.proof_deadline and order.proof_deadline < timezone.now():
            raise serializers.ValidationError("El plazo de comprobante venció.")

        if data["currency"] != order.currency or data["amount"] != order.total:
            raise serializers.ValidationError(
                "Moneda o importe no coincide con el pedido."
            )

        # Si había pago rechazado, OneToOne impide otro: actualizar o eliminar previo
        existing = Payment.objects.filter(order=order).first()
        if existing:
            if existing.status == Payment.Status.APPROVED:
                raise serializers.ValidationError("Este pedido ya tiene un pago aprobado.")
            # Reemplazar datos del pago rechazado / en revisión
            existing.bank = data["bank"]
            existing.reference = data["reference"]
            existing.amount = data["amount"]
            existing.currency = data["currency"]
            existing.status = Payment.Status.UNDER_REVIEW
            existing.review_note = ""
            existing.reviewed_by = None
            existing.reviewed_at = None
            existing.save()
            payment = existing
        else:
            payment = Payment.objects.create(
                order=order,
                bank=data["bank"],
                reference=data["reference"],
                amount=data["amount"],
                currency=data["currency"],
            )

        original_name = data["file"].name
        proof = PaymentProof.objects.create(
            payment=payment,
            file=data["file"],
            original_filename=original_name,
        )
        old = order.status
        order.status = Order.Status.UNDER_REVIEW
        order.save(update_fields=["status", "updated_at"])
        OrderStatusHistory.objects.create(
            order=order,
            old_status=old,
            new_status=order.status,
            actor=user,
            note="Comprobante recibido; pendiente de verificación.",
        )
        transaction.on_commit(
            lambda: enqueue_email(
                "SELLER_PAYMENT_REVIEW",
                {"order_id": order.pk, "payment_id": payment.pk},
            )
        )
        transaction.on_commit(
            lambda: enqueue_email(
                "CUSTOMER_PROOF_RECEIVED",
                {"order_id": order.pk, "customer_email": user.email},
            )
        )
        return proof


class PaymentProofReadSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    is_image = serializers.SerializerMethodField()

    class Meta:
        model = PaymentProof
        fields = ("id", "original_filename", "uploaded_at", "file_url", "is_image")

    def get_file_url(self, obj):
        return f"/api/v1/payments/proofs/{obj.pk}/file/"

    def get_is_image(self, obj):
        name = (obj.original_filename or obj.file.name or "").lower()
        return name.endswith((".jpg", ".jpeg", ".png", ".gif", ".webp"))


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.IntegerField(source="order_id", read_only=True)
    customer_email = serializers.EmailField(
        source="order.customer.email", read_only=True
    )
    order_total = serializers.DecimalField(
        source="order.total", max_digits=14, decimal_places=2, read_only=True
    )
    order_currency = serializers.CharField(source="order.currency", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    proofs = PaymentProofReadSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = (
            "id",
            "order_number",
            "customer_email",
            "bank",
            "reference",
            "amount",
            "currency",
            "order_total",
            "order_currency",
            "order_status",
            "status",
            "submitted_at",
            "reviewed_at",
            "review_note",
            "proofs",
        )
        read_only_fields = fields




class PaymentMethodConfigSerializer(serializers.ModelSerializer):
    instruction_lines = serializers.SerializerMethodField()
    qr_image_url = serializers.SerializerMethodField()
    method_type_label = serializers.CharField(source="get_method_type_display", read_only=True)

    class Meta:
        model = PaymentMethodConfig
        fields = (
            "id",
            "method_type",
            "method_type_label",
            "currency",
            "label",
            "is_active",
            "sort_order",
            "bank_name",
            "account_number",
            "account_holder",
            "document_id",
            "phone",
            "email",
            "extra_instructions",
            "reference_hint",
            "qr_image",
            "qr_image_url",
            "instruction_lines",
            "updated_at",
            "created_at",
        )
        read_only_fields = ("id", "created_at", "updated_at", "instruction_lines", "qr_image_url", "method_type_label")

    def get_instruction_lines(self, obj):
        return obj.instruction_lines()

    def get_qr_image_url(self, obj):
        if not obj.qr_image:
            return None
        request = self.context.get("request")
        url = obj.qr_image.url
        if request is not None:
            return request.build_absolute_uri(url)
        return url
