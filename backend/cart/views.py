from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.conf import settings
from .models import Cart, CartItem
from .serializers import CartSerializer
from catalog.models import Product


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_cart(self, user):
        return Cart.objects.get_or_create(user=user)[0]

    def get(self, request):
        return Response(CartSerializer(self.get_cart(request.user), context={'request': request}).data)

    def post(self, request):
        product = Product.objects.filter(
            pk=request.data.get("product_id"), is_active=True
        ).first()
        if not product:
            return Response({"detail": "Producto no encontrado."}, status=404)
        try:
            qty = int(request.data.get("quantity", 1))
        except (ValueError, TypeError):
            return Response({"detail": "Cantidad inválida."}, status=400)
        max_qty = getattr(settings, "MAX_CART_ITEM_QUANTITY", 50)
        if qty < 1:
            return Response(
                {"detail": "Cantidad debe ser mayor que cero."}, status=400
            )
        if qty > max_qty:
            return Response(
                {"detail": f"Cantidad máxima permitida por ítem: {max_qty}."},
                status=400,
            )
        cart = self.get_cart(request.user)
        item, _ = CartItem.objects.get_or_create(cart=cart, product=product)
        item.quantity = qty
        item.save()
        return Response(CartSerializer(cart, context={'request': request}).data, status=201)

    def patch(self, request):
        item = CartItem.objects.filter(
            pk=request.data.get("item_id"), cart__user=request.user
        ).first()
        if not item:
            return Response({"detail": "Ítem no encontrado."}, status=404)
        try:
            qty = int(request.data.get("quantity", 0))
        except (ValueError, TypeError):
            return Response({"detail": "Cantidad inválida."}, status=400)
        max_qty = getattr(settings, "MAX_CART_ITEM_QUANTITY", 50)
        if qty <= 0:
            item.delete()
        else:
            if qty > max_qty:
                return Response(
                    {"detail": f"Cantidad máxima permitida por ítem: {max_qty}."},
                    status=400,
                )
            item.quantity = qty
            item.save()
        return Response(CartSerializer(item.cart if qty > 0 else self.get_cart(request.user)).data)

    def delete(self, request):
        self.get_cart(request.user).items.all().delete()
        return Response(status=204)
