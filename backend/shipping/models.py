from django.db import models
from sales.models import Order
class Carrier(models.Model):
    name=models.CharField(max_length=120); contact=models.CharField(max_length=120,blank=True)
    def __str__(self): return self.name
class Shipment(models.Model):
    class Status(models.TextChoices):
        PENDING="PENDING","Pendiente"; PREPARING="PREPARING","Preparando"
        SHIPPED="SHIPPED","Despachado"; DELIVERED="DELIVERED","Entregado"
    order=models.OneToOneField(Order,on_delete=models.PROTECT,related_name="shipment")
    carrier=models.ForeignKey(Carrier,null=True,blank=True,on_delete=models.SET_NULL)
    tracking_code=models.CharField(max_length=120,blank=True)
    status=models.CharField(max_length=20,choices=Status.choices,default=Status.PENDING)
    shipped_at=models.DateTimeField(null=True,blank=True); delivered_at=models.DateTimeField(null=True,blank=True)
    notes=models.TextField(blank=True)
