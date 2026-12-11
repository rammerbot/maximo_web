from django.contrib import admin
from .models import Order,OrderItem,OrderStatusHistory
class ItemInline(admin.TabularInline): model=OrderItem; extra=0; readonly_fields=("sku_snapshot","name_snapshot","quantity","unit_price_snapshot","line_total")
@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display=("id","customer","status","currency","total","created_at")
    list_filter=("status","currency","delivery_method")
    inlines=(ItemInline,)
admin.site.register(OrderStatusHistory)
