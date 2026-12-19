from django.contrib import admin
from .models import Payment, PaymentProof, PaymentMethodConfig


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "bank", "reference", "amount", "currency", "status", "submitted_at")
    list_filter = ("status", "currency")


@admin.register(PaymentProof)
class PaymentProofAdmin(admin.ModelAdmin):
    list_display = ("id", "payment", "original_filename", "uploaded_at")


@admin.register(PaymentMethodConfig)
class PaymentMethodConfigAdmin(admin.ModelAdmin):
    list_display = ("label", "method_type", "currency", "is_active", "sort_order", "updated_at")
    list_filter = ("method_type", "currency", "is_active")
    search_fields = ("label", "account_number", "account_holder", "email")
