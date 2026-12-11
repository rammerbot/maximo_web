from django.contrib import admin
from .models import Stock,StockReservation,StockMovement,StockAdjustment
admin.site.register([Stock,StockReservation,StockMovement,StockAdjustment])
