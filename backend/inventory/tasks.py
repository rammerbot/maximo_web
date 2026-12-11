from celery import shared_task
from .models import Stock
from notifications.services import enqueue_email
@shared_task
def check_low_stock():
    low=Stock.objects.filter(quantity__lte=models_f("minimum_quantity"))
    return {"low_stock_count":low.count()}
def models_f(name):
    from django.db.models import F
    return F(name)
