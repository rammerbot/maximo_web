from rest_framework import generics, permissions, status, viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from django.contrib.auth.password_validation import validate_password
from audit.services import log_event
from .permissions import IsSeller, IsAdmin
from .serializers import (
    RegisterSerializer, MeSerializer, ChangePasswordSerializer,
    SellerCreateSerializer, UserAdminSerializer,
)
from .models import User


class AuthThrottle(AnonRateThrottle):
    scope = "auth"


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def perform_update(self, serializer):
        old_email = self.request.user.email
        user = serializer.save()
        log_event(
            actor=self.request.user,
            action="PROFILE_UPDATE",
            entity="User",
            entity_id=user.pk,
            details={"email_changed": old_email != user.email},
            ip=self.request.META.get("REMOTE_ADDR"),
        )


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        ser = ChangePasswordSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        if not request.user.check_password(ser.validated_data["old_password"]):
            return Response({"detail": "Contraseña actual incorrecta."}, status=400)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save()
        log_event(
            actor=request.user,
            action="PASSWORD_CHANGE",
            entity="User",
            entity_id=request.user.pk,
            ip=request.META.get("REMOTE_ADDR"),
        )
        return Response({"detail": "Contraseña actualizada."})


class SellerUserViewSet(viewsets.ModelViewSet):
    """Gestión de usuarios: solo ADMIN (listado/alta/edición)."""
    permission_classes = [IsAdmin]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        if self.request.user.role != "ADMIN":
            return User.objects.filter(role="SELLER")
        return User.objects.filter(role__in=["SELLER", "ADMIN", "CUSTOMER"]).order_by("-date_joined")

    def get_serializer_class(self):
        if self.action == "create":
            return SellerCreateSerializer
        return UserAdminSerializer

    def perform_create(self, serializer):
        if self.request.user.role != "ADMIN":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Solo administradores pueden crear vendedores.")
        user = serializer.save()
        log_event(
            actor=self.request.user,
            action="SELLER_CREATE",
            entity="User",
            entity_id=user.pk,
            details={"username": user.username, "role": user.role},
            ip=self.request.META.get("REMOTE_ADDR"),
        )

    def partial_update(self, request, *args, **kwargs):
        if request.user.role != "ADMIN":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Solo administradores pueden modificar usuarios.")
        return super().partial_update(request, *args, **kwargs)
