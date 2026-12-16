from rest_framework import serializers
from django.utils.text import slugify
from .models import Product, Category, Brand, MotorcycleBrand, MotorcycleModel


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug", "is_active")
        read_only_fields = ("slug",)

    def create(self, validated_data):
        name = validated_data["name"]
        base = slugify(name) or "categoria"
        slug = base
        i = 1
        while Category.objects.filter(slug=slug).exists():
            slug = f"{base}-{i}"
            i += 1
        validated_data["slug"] = slug
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "name" in validated_data and validated_data["name"] != instance.name:
            base = slugify(validated_data["name"]) or instance.slug
            slug = base
            i = 1
            while Category.objects.filter(slug=slug).exclude(pk=instance.pk).exists():
                slug = f"{base}-{i}"
                i += 1
            validated_data["slug"] = slug
        return super().update(instance, validated_data)


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = "__all__"


class MotorcycleBrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = MotorcycleBrand
        fields = "__all__"


class MotorcycleModelSerializer(serializers.ModelSerializer):
    brand_name = serializers.CharField(source="brand.name", read_only=True)

    class Meta:
        model = MotorcycleModel
        fields = "__all__"


class ProductSerializer(serializers.ModelSerializer):
    """Lectura pública: sin costo ni detalle interno de inventario."""
    category_name = serializers.CharField(source="category.name", read_only=True)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)
    stock = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id", "sku", "name", "description", "category", "category_name",
            "brand", "brand_name", "price_usd", "image",
            "is_active", "created_at", "updated_at", "stock",
        )
        read_only_fields = ("created_at", "updated_at")

    def get_image(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        if request is not None:
            return request.build_absolute_uri(url)
        return url

    def get_stock(self, obj):
        if hasattr(obj, "stock") and obj.stock:
            s = obj.stock
            reserved = getattr(s, "reserved_quantity", 0) or 0
            available = getattr(s, "available_quantity", None)
            if available is None:
                available = (s.quantity or 0) - reserved
            return {
                "available_quantity": max(0, int(available)),
                "in_stock": int(available) > 0,
            }
        return {"available_quantity": 0, "in_stock": False}


class ProductSellerSerializer(ProductSerializer):
    """Lectura para seller/admin: incluye costo y stock interno."""

    class Meta(ProductSerializer.Meta):
        fields = (
            "id", "sku", "name", "description", "category", "category_name",
            "brand", "brand_name", "cost_usd", "price_usd", "image",
            "is_active", "created_at", "updated_at", "stock",
        )

    def get_stock(self, obj):
        if hasattr(obj, "stock") and obj.stock:
            s = obj.stock
            reserved = getattr(s, "reserved_quantity", 0) or 0
            available = getattr(s, "available_quantity", None)
            if available is None:
                available = (s.quantity or 0) - reserved
            return {
                "quantity": s.quantity,
                "reserved_quantity": reserved,
                "available_quantity": available,
                "minimum_quantity": s.minimum_quantity,
            }
        return None


class ProductWriteSerializer(serializers.ModelSerializer):
    initial_stock = serializers.IntegerField(required=False, default=0, write_only=True)
    minimum_quantity = serializers.IntegerField(required=False, default=0, write_only=True)
    brand = serializers.PrimaryKeyRelatedField(
        queryset=Brand.objects.all(), required=True, allow_null=False
    )
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Product
        fields = (
            "id", "sku", "name", "description", "category", "brand",
            "cost_usd", "price_usd", "image", "is_active",
            "initial_stock", "minimum_quantity",
        )

    def to_internal_value(self, data):
        # FormData sends strings; normalize empty brand and boolean is_active
        if hasattr(data, "get"):
            mutable = data.copy() if hasattr(data, "copy") else dict(data)
            brand = mutable.get("brand")
            if brand in ("", "null", "undefined", None):
                if hasattr(mutable, "_mutable"):
                    mutable._mutable = True
                mutable["brand"] = None
            ia = mutable.get("is_active")
            if isinstance(ia, str):
                mutable["is_active"] = ia.lower() in ("1", "true", "yes", "on")
            data = mutable
        return super().to_internal_value(data)
