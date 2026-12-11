from django.contrib import admin
from .models import ExchangeRate,IntegrationLog
@admin.register(ExchangeRate)
class ExchangeRateAdmin(admin.ModelAdmin):
    list_display=("currency","ves_per_unit","effective_date","fetched_at","is_current")
    readonly_fields=("currency","ves_per_unit","effective_date","fetched_at","source_url","source_name","source_payload","is_current")
    def has_add_permission(self,request): return False
    def has_change_permission(self,request,obj=None): return False
admin.site.register(IntegrationLog)
