from django.contrib import admin
from .models import *
class CompatibilityInline(admin.TabularInline):
    model=ProductCompatibility; extra=1
@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display=("sku","name","category","price_usd","is_active")
    search_fields=("sku","name"); list_filter=("category","brand","is_active"); inlines=(CompatibilityInline,)
admin.site.register([Category,Brand,MotorcycleBrand,MotorcycleModel,ProductCompatibility])
