from rest_framework import serializers
from .models import Order, OrderItem, OrderStatusHistory


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "id",
            "sku_snapshot",
            "name_snapshot",
            "quantity",
            "unit_price_snapshot",
            "line_total",
        )


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    customer_email = serializers.EmailField(source="customer.email", read_only=True)

    class Meta:
        model = Order
        fields = (
            "id",
            "status",
            "currency",
            "delivery_method",
            "delivery_address",
            "subtotal",
            "total",
            "exchange_rate_value",
            "exchange_rate_effective_date",
            "created_at",
            "proof_deadline",
            "paid_at",
            "tracking_number",
            "shipped_at",
            "picked_up_at",
            "customer_email",
            "items",
        )
