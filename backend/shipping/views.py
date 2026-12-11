from rest_framework import viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError
from django.utils import timezone
from accounts.permissions import IsSeller, IsOwnerOrSeller
from .models import Shipment
from .serializers import ShipmentSerializer


class ShipmentViewSet(viewsets.ModelViewSet):
    queryset = Shipment.objects.select_related("order", "carrier")
    serializer_class = ShipmentSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrSeller]

    def get_queryset(self):
        if self.request.user.role in ("SELLER", "ADMIN"):
            return super().get_queryset()
        return Shipment.objects.filter(order__customer=self.request.user)

    def create(self, request, *args, **kwargs):
        raise PermissionDenied("Los despachos se crean desde administración.")

    @action(detail=True, methods=["post"])
    def update_status(self, request, pk=None):
        if request.user.role not in ("SELLER", "ADMIN"):
            raise PermissionDenied
        obj = self.get_object()
        value = request.data.get("status")
        if value not in dict(Shipment.Status.choices):
            raise ValidationError("Estado inválido.")
        obj.status = value
        if value == "SHIPPED":
            obj.shipped_at = timezone.now()
        if value == "DELIVERED":
            obj.delivered_at = timezone.now()
        obj.save()
        return Response({"id": obj.pk, "status": obj.status})
