from rest_framework import viewsets, serializers
from rest_framework.permissions import IsAuthenticated
from accounts.permissions import IsSeller
from .models import AuditEvent


class AuditEventSerializer(serializers.ModelSerializer):
    actor_email = serializers.SerializerMethodField()

    class Meta:
        model = AuditEvent
        fields = ("id", "actor", "actor_email", "action", "entity", "entity_id", "details", "ip_address", "created_at")

    def get_actor_email(self, obj):
        return getattr(obj.actor, "email", None) if obj.actor else None


class AuditEventViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsSeller]
    serializer_class = AuditEventSerializer
    queryset = AuditEvent.objects.select_related("actor").order_by("-created_at")
    filterset_fields = ("action", "entity")
    search_fields = ("action", "entity", "entity_id")
