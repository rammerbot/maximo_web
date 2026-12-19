from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated
from django.db import transaction
from accounts.permissions import IsSeller
from inventory.models import Stock
from audit.services import log_event
from .models import Product, Category, Brand, MotorcycleBrand, MotorcycleModel
from .serializers import (
    ProductSerializer, ProductSellerSerializer, ProductWriteSerializer, CategorySerializer,
    BrandSerializer, MotorcycleBrandSerializer, MotorcycleModelSerializer,
)


def _actor_ip(request):
    return request.META.get("REMOTE_ADDR")


class ProductViewSet(viewsets.ModelViewSet):
    search_fields = ("name", "sku", "description", "brand__name")
    filterset_fields = ("category", "brand", "is_active")
    ordering_fields = ("name", "price_usd", "created_at")

    def get_queryset(self):
        qs = Product.objects.select_related("category", "brand", "stock").prefetch_related("compatibilities")
        user = self.request.user
        role = getattr(user, "role", None) if user.is_authenticated else None
        if user.is_authenticated and (
            role in ("SELLER", "ADMIN") or getattr(user, "is_staff", False) or getattr(user, "is_superuser", False)
        ):
            return qs.order_by("-updated_at")
        return qs.filter(is_active=True).order_by("-created_at")

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ProductWriteSerializer
        user = self.request.user
        if user.is_authenticated and (
            getattr(user, "role", None) in ("SELLER", "ADMIN")
            or getattr(user, "is_staff", False)
            or getattr(user, "is_superuser", False)
        ):
            return ProductSellerSerializer
        return ProductSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "hard_delete", "reactivate"):
            return [IsAuthenticated(), IsSeller()]
        return [IsAuthenticatedOrReadOnly()]

    @transaction.atomic
    def perform_create(self, serializer):
        initial_stock = serializer.validated_data.pop("initial_stock", 0)
        minimum_quantity = serializer.validated_data.pop("minimum_quantity", 0)
        product = serializer.save()
        Stock.objects.get_or_create(
            product=product,
            defaults={"quantity": initial_stock, "minimum_quantity": minimum_quantity, "reserved_quantity": 0},
        )
        log_event(
            actor=self.request.user,
            action="PRODUCT_CREATE",
            entity="Product",
            entity_id=product.pk,
            details={
                "sku": product.sku,
                "name": product.name,
                "price_usd": str(product.price_usd),
                "category_id": product.category_id,
                "initial_stock": initial_stock,
            },
            ip=_actor_ip(self.request),
        )

    def perform_update(self, serializer):
        serializer.validated_data.pop("initial_stock", None)
        inst = serializer.instance
        old_image = getattr(inst.image, "name", None) or ""
        old = {
            "sku": inst.sku,
            "name": inst.name,
            "description": (inst.description or "")[:200],
            "price_usd": str(inst.price_usd),
            "cost_usd": str(getattr(inst, "cost_usd", "") or ""),
            "is_active": inst.is_active,
            "category_id": inst.category_id,
            "brand_id": inst.brand_id,
            "image": old_image,
        }
        product = serializer.save()
        new_image = getattr(product.image, "name", None) or ""
        log_event(
            actor=self.request.user,
            action="PRODUCT_UPDATE",
            entity="Product",
            entity_id=product.pk,
            details={
                "summary": product.name,
                "sku": product.sku,
                "before": old,
                "after": {
                    "sku": product.sku,
                    "name": product.name,
                    "description": (product.description or "")[:200],
                    "price_usd": str(product.price_usd),
                    "cost_usd": str(getattr(product, "cost_usd", "") or ""),
                    "is_active": product.is_active,
                    "category_id": product.category_id,
                    "brand_id": product.brand_id,
                    "image": new_image,
                },
            },
            ip=_actor_ip(self.request),
        )

    def perform_destroy(self, instance):
        """Suspensión (soft-delete)."""
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        log_event(
            actor=self.request.user,
            action="PRODUCT_SUSPEND",
            entity="Product",
            entity_id=instance.pk,
            details={"sku": instance.sku, "name": instance.name},
            ip=_actor_ip(self.request),
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsSeller])
    def reactivate(self, request, pk=None):
        product = self.get_object()
        product.is_active = True
        product.save(update_fields=["is_active", "updated_at"])
        log_event(
            actor=request.user,
            action="PRODUCT_REACTIVATE",
            entity="Product",
            entity_id=product.pk,
            details={"sku": product.sku, "name": product.name},
            ip=_actor_ip(request),
        )
        return Response(ProductSerializer(product).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsSeller])
    def hard_delete(self, request, pk=None):
        product = self.get_object()
        sku, name, pid = product.sku, product.name, product.pk
        product.delete()
        log_event(
            actor=request.user,
            action="PRODUCT_DELETE",
            entity="Product",
            entity_id=pid,
            details={"sku": sku, "name": name, "hard": True},
            ip=_actor_ip(request),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    search_fields = ("name", "slug")
    filterset_fields = ("is_active",)

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "reactivate"):
            return [IsAuthenticated(), IsSeller()]
        return [IsAuthenticatedOrReadOnly()]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user, "role", None) if user.is_authenticated else None
        if user.is_authenticated and (
            role in ("SELLER", "ADMIN") or getattr(user, "is_staff", False) or getattr(user, "is_superuser", False)
        ):
            return Category.objects.all().order_by("name")
        return Category.objects.filter(is_active=True).order_by("name")

    def perform_create(self, serializer):
        cat = serializer.save()
        log_event(
            actor=self.request.user,
            action="CATEGORY_CREATE",
            entity="Category",
            entity_id=cat.pk,
            details={"name": cat.name, "slug": cat.slug},
            ip=_actor_ip(self.request),
        )

    def perform_update(self, serializer):
        old = {"name": serializer.instance.name, "is_active": serializer.instance.is_active}
        cat = serializer.save()
        log_event(
            actor=self.request.user,
            action="CATEGORY_UPDATE",
            entity="Category",
            entity_id=cat.pk,
            details={"before": old, "after": {"name": cat.name, "is_active": cat.is_active, "slug": cat.slug}},
            ip=_actor_ip(self.request),
        )

    def perform_destroy(self, instance):
        """Suspensión de categoría (soft)."""
        instance.is_active = False
        instance.save(update_fields=["is_active"])
        log_event(
            actor=self.request.user,
            action="CATEGORY_SUSPEND",
            entity="Category",
            entity_id=instance.pk,
            details={"name": instance.name, "slug": instance.slug},
            ip=_actor_ip(self.request),
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsSeller])
    def reactivate(self, request, pk=None):
        cat = self.get_object()
        cat.is_active = True
        cat.save(update_fields=["is_active"])
        log_event(
            actor=request.user,
            action="CATEGORY_REACTIVATE",
            entity="Category",
            entity_id=cat.pk,
            details={"name": cat.name},
            ip=_actor_ip(request),
        )
        return Response(CategorySerializer(cat).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsSeller])
    def hard_delete(self, request, pk=None):
        cat = self.get_object()
        if cat.products.exists():
            return Response(
                {"detail": "No se puede eliminar: la categoría tiene productos. Suspéndela o reasigna los productos."},
                status=400,
            )
        name, slug, pid = cat.name, cat.slug, cat.pk
        cat.delete()
        log_event(
            actor=request.user,
            action="CATEGORY_DELETE",
            entity="Category",
            entity_id=pid,
            details={"name": name, "slug": slug, "hard": True},
            ip=_actor_ip(request),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class BrandViewSet(viewsets.ModelViewSet):
    """Marcas de producto (NGK, Motul, etc.)."""
    serializer_class = BrandSerializer
    search_fields = ("name",)
    queryset = Brand.objects.all().order_by("name")

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAuthenticated(), IsSeller()]
        return [IsAuthenticatedOrReadOnly()]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user, "role", None) if user.is_authenticated else None
        if user.is_authenticated and (
            role in ("SELLER", "ADMIN") or getattr(user, "is_staff", False) or getattr(user, "is_superuser", False)
        ):
            return Brand.objects.all().order_by("name")
        return Brand.objects.filter(is_active=True).order_by("name")


class MotorcycleBrandViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MotorcycleBrand.objects.all()
    serializer_class = MotorcycleBrandSerializer


class MotorcycleModelViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MotorcycleModel.objects.select_related("brand")
    serializer_class = MotorcycleModelSerializer
    filterset_fields = ("brand",)
