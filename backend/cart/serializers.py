from rest_framework import serializers
from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    sku = serializers.CharField(source="product.sku", read_only=True)
    price_usd = serializers.DecimalField(
        source="product.price_usd", max_digits=14, decimal_places=2, read_only=True
    )
    image = serializers.SerializerMethodField()
    # Nested product for frontend compatibility
    product = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = (
            "id",
            "product",
            "product_id",
            "product_name",
            "sku",
            "price_usd",
            "image",
            "quantity",
        )

    def get_image(self, obj):
        if obj.product.image:
            request = self.context.get("request")
            url = obj.product.image.url
            if request:
                return request.build_absolute_uri(url)
            return url
        return None

    def get_product(self, obj):
        p = obj.product
        request = self.context.get("request")
        image = None
        if p.image:
            image = request.build_absolute_uri(p.image.url) if request else p.image.url
        return {
            "id": p.id,
            "sku": p.sku,
            "name": p.name,
            "price_usd": str(p.price_usd),
            "image": image,
            "is_active": p.is_active,
        }


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)

    class Meta:
        model = Cart
        fields = ("id", "items", "updated_at")
