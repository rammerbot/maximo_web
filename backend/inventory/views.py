from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import serializers
from accounts.permissions import IsSeller, IsAdmin
from audit.services import log_event
from .models import Stock, StockMovement, StockAdjustment
from .services import adjust_stock
from catalog.models import Product


class StockSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    available_quantity = serializers.IntegerField(read_only=True)

    class Meta:
        model = Stock
        fields = (
            "id", "product", "product_name", "product_sku",
            "quantity", "reserved_quantity", "available_quantity",
            "minimum_quantity", "version", "updated_at",
        )
        read_only_fields = ("quantity", "reserved_quantity", "version", "updated_at")


class StockMovementSerializer(serializers.ModelSerializer):
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = StockMovement
        fields = ("id", "product", "product_sku", "quantity_delta", "reason", "reference", "actor", "actor_name", "created_at")

    def get_actor_name(self, obj):
        return str(obj.actor) if obj.actor else None


class StockViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsSeller]

    def get_permissions(self):
        # Solo ADMIN puede ajustar inventario; SELLER solo consulta
        if getattr(self, "action", None) == "adjust":
            return [IsAuthenticated(), IsAdmin()]
        return [IsAuthenticated(), IsSeller()]

    serializer_class = StockSerializer
    queryset = Stock.objects.select_related("product").order_by("product__name")
    filterset_fields = ("product",)
    search_fields = ("product__name", "product__sku")

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsAdmin])
    def adjust(self, request, pk=None):
        stock = self.get_object()
        try:
            delta = int(request.data.get("delta", 0))
        except (TypeError, ValueError):
            return Response({"detail": "delta inválido"}, status=400)
        reason = request.data.get("reason", "Ajuste manual")
        if delta == 0:
            return Response({"detail": "delta no puede ser 0"}, status=400)
        qty_before = stock.quantity
        reserved_before = stock.reserved_quantity
        try:
            stock = adjust_stock(product=stock.product, delta=delta, reason=reason, actor=request.user)
        except Exception as e:
            return Response({"detail": str(e)}, status=400)
        StockAdjustment.objects.create(
            product=stock.product, delta=delta, reason=reason, created_by=request.user
        )
        log_event(
            actor=request.user,
            action="STOCK_ADJUST",
            entity="Stock",
            entity_id=stock.pk,
            details={
                "product_id": stock.product_id,
                "product_sku": getattr(stock.product, "sku", ""),
                "product_name": getattr(stock.product, "name", ""),
                "reason": reason,
                "delta": delta,
                "quantity_before": qty_before,
                "quantity_after": stock.quantity,
                "reserved_before": reserved_before,
                "reserved_after": stock.reserved_quantity,
            },
            ip=request.META.get("REMOTE_ADDR"),
        )
        return Response(StockSerializer(stock).data)

    @action(detail=False, methods=["get"])
    def low(self, request):
        """Products at or below minimum_quantity (available)."""
        low = []
        for s in Stock.objects.select_related("product").all():
            avail = s.quantity - s.reserved_quantity
            if avail <= s.minimum_quantity:
                low.append(s)
        return Response(StockSerializer(low, many=True).data)


class StockMovementViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsSeller]
    serializer_class = StockMovementSerializer
    queryset = StockMovement.objects.select_related("product", "actor").order_by("-created_at")
    filterset_fields = ("product",)
