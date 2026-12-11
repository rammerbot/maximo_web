from rest_framework import serializers
from .models import Shipment
class ShipmentSerializer(serializers.ModelSerializer):
    order_id=serializers.IntegerField(read_only=True)
    class Meta:
        model=Shipment
        fields=("id","order_id","carrier","tracking_code","status","shipped_at","delivered_at","notes")
