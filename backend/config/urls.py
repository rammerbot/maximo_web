from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
    TokenBlacklistView,
)
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)
from accounts.views import RegisterView, MeView, ChangePasswordView, SellerUserViewSet
from accounts.address_views import AddressViewSet
from catalog.views import (
    ProductViewSet,
    CategoryViewSet,
    BrandViewSet,
    MotorcycleBrandViewSet,
    MotorcycleModelViewSet,
)
from cart.views import CartView
from sales.views import OrderViewSet, SellerOrderViewSet
from payments.views import PaymentProofCreateView, SellerPaymentViewSet, PrivateProofView, PaymentMethodConfigViewSet
from shipping.views import ShipmentViewSet
from core.views import CurrentRateView
from core.dashboard import DashboardStatsView
from inventory.views import StockViewSet, StockMovementViewSet
from audit.views import AuditEventViewSet


class AuthThrottle(AnonRateThrottle):
    scope = "auth"


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [AuthThrottle]


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_classes = [AuthThrottle]


@api_view(["GET"])
@permission_classes([AllowAny])
def api_root(request, format=None):
    """Índice público: solo recursos de tienda (sin rutas admin/seller)."""
    def abs_url(path: str) -> str:
        return request.build_absolute_uri(path)

    return Response(
        {
            "products": abs_url("/api/v1/products/"),
            "categories": abs_url("/api/v1/categories/"),
            "brands": abs_url("/api/v1/brands/"),
            "motorcycle-brands": abs_url("/api/v1/motorcycle-brands/"),
            "motorcycle-models": abs_url("/api/v1/motorcycle-models/"),
            "exchange-rate": abs_url("/api/v1/exchange-rate/current/"),
            "auth": {
                "register": abs_url("/api/v1/auth/register/"),
                "token": abs_url("/api/v1/auth/token/"),
                "refresh": abs_url("/api/v1/auth/token/refresh/"),
            },
        }
    )


router = SimpleRouter()
router.register("addresses", AddressViewSet, basename="addresses")
router.register("products", ProductViewSet, basename="products")
router.register("categories", CategoryViewSet, basename="categories")
router.register("brands", BrandViewSet, basename="brands")
router.register("motorcycle-brands", MotorcycleBrandViewSet, basename="motorcycle-brands")
router.register("motorcycle-models", MotorcycleModelViewSet, basename="motorcycle-models")
router.register("orders", OrderViewSet, basename="orders")
router.register("seller/orders", SellerOrderViewSet, basename="seller-orders")
router.register("seller/payments", SellerPaymentViewSet, basename="seller-payments")
router.register("payment-methods", PaymentMethodConfigViewSet, basename="payment-methods")
router.register("shipments", ShipmentViewSet, basename="shipments")
router.register("admin/stock", StockViewSet, basename="admin-stock")
router.register("admin/stock-movements", StockMovementViewSet, basename="admin-stock-movements")
router.register("admin/users", SellerUserViewSet, basename="admin-users")
router.register("admin/audit", AuditEventViewSet, basename="admin-audit")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/register/", RegisterView.as_view()),
    path("api/v1/auth/token/", ThrottledTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/v1/auth/token/refresh/", ThrottledTokenRefreshView.as_view()),
    path("api/v1/auth/token/blacklist/", TokenBlacklistView.as_view()),
    path("api/v1/auth/me/", MeView.as_view()),
    path("api/v1/auth/change-password/", ChangePasswordView.as_view()),
    path("api/v1/cart/", CartView.as_view()),
    path("api/v1/payments/proofs/", PaymentProofCreateView.as_view()),
    path("api/v1/payments/proofs/<int:proof_id>/file/", PrivateProofView.as_view()),
    path("api/v1/exchange-rate/current/", CurrentRateView.as_view()),
    path("api/v1/admin/dashboard/", DashboardStatsView.as_view()),
    path("api/v1/", api_root, name="api-root"),
    path("api/v1/", include(router.urls)),
]

# Documentación OpenAPI solo para staff/admin (JWT o sesión)
_docs_perm = [IsAdminUser]
urlpatterns += [
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=_docs_perm), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=_docs_perm),
        name="swagger-ui",
    ),
    path(
        "api/redoc/",
        SpectacularRedocView.as_view(url_name="schema", permission_classes=_docs_perm),
        name="redoc",
    ),
]

# Imágenes de producto (MEDIA_ROOT). En producción DEBUG=False y static() no aplica;
# sin esta ruta /media/ devuelve 404 aunque el archivo exista en el volumen.
# private_media NO se expone aquí (comprobantes solo por vista autenticada).
from django.urls import re_path
from django.views.static import serve as media_serve

urlpatterns += [
    re_path(
        r"^media/(?P<path>.*)$",
        media_serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
]
