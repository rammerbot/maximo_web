from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User,CustomerProfile,Address
@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets=UserAdmin.fieldsets+(("Permisos de tienda",{"fields":("role",)}),)
@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display=("user","national_id","phone")
    search_fields=("user__email","national_id")
admin.site.register(Address)
