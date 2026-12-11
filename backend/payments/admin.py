from django.contrib import admin
from .models import Payment,PaymentProof
class ProofInline(admin.TabularInline): model=PaymentProof; extra=0; readonly_fields=("uploaded_at",)
@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display=("id","order","bank","reference","amount","currency","status","submitted_at")
    list_filter=("status","currency"); inlines=(ProofInline,)
admin.site.register(PaymentProof)
