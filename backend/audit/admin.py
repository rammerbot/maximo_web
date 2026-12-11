from django.contrib import admin
from .models import AuditEvent
@admin.register(AuditEvent)
class AuditAdmin(admin.ModelAdmin):
    list_display=("created_at","actor","action","entity","entity_id")
    readonly_fields=("actor","action","entity","entity_id","details","ip_address","created_at")
