from django.contrib import admin
from .models import EmailNotification
@admin.register(EmailNotification)
class EmailNotificationAdmin(admin.ModelAdmin):
    list_display=("event","recipient","status","attempts","created_at","sent_at")
    readonly_fields=("event","recipient","subject","body","status","attempts","last_error","created_at","sent_at")
