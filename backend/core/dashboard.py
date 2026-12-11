from datetime import timedelta
from decimal import Decimal
from django.utils import timezone
from django.db.models import Sum, Count, Q, F
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from accounts.permissions import IsSeller
from sales.models import Order, OrderItem
from inventory.models import Stock
from payments.models import Payment
from catalog.models import Product


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated, IsSeller]

    def get(self, request):
        now = timezone.now()
        today = now.date()
        week_ago = now - timedelta(days=7)
        month_ago = now - timedelta(days=30)

        paid_statuses = ["PAID", "PREPARING", "READY_PICKUP", "SHIPPED", "COMPLETED"]

        orders_qs = Order.objects.all()
        sales_qs = orders_qs.filter(status__in=paid_statuses)

        total_sales = sales_qs.aggregate(s=Sum("total"))["s"] or Decimal("0")
        sales_month = sales_qs.filter(paid_at__gte=month_ago).aggregate(s=Sum("total"))["s"] or Decimal("0")
        sales_week = sales_qs.filter(paid_at__gte=week_ago).aggregate(s=Sum("total"))["s"] or Decimal("0")
        orders_today = orders_qs.filter(created_at__date=today).count()
        orders_pending_proof = orders_qs.filter(status="AWAITING_PROOF").count()
        orders_under_review = orders_qs.filter(status="UNDER_REVIEW").count()
        payments_pending = Payment.objects.filter(status="UNDER_REVIEW").count()

        # Low stock
        low_stock = []
        for s in Stock.objects.select_related("product").all():
            avail = s.quantity - s.reserved_quantity
            if avail <= s.minimum_quantity:
                low_stock.append({
                    "product_id": s.product_id,
                    "sku": s.product.sku,
                    "name": s.product.name,
                    "available": avail,
                    "minimum": s.minimum_quantity,
                    "quantity": s.quantity,
                    "reserved": s.reserved_quantity,
                })

        # Top products by quantity sold (paid orders)
        top_products = (
            OrderItem.objects.filter(order__status__in=paid_statuses)
            .values("sku_snapshot", "name_snapshot")
            .annotate(qty=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-qty")[:10]
        )

        # Recent orders
        recent = list(
            orders_qs.order_by("-created_at")[:10].values(
                "id", "status", "currency", "total", "created_at", "customer__email"
            )
        )

        # Status breakdown
        status_breakdown = list(
            orders_qs.values("status").annotate(count=Count("id")).order_by("status")
        )

        return Response({
            "kpis": {
                "total_sales": str(total_sales),
                "sales_month": str(sales_month),
                "sales_week": str(sales_week),
                "orders_today": orders_today,
                "orders_pending_proof": orders_pending_proof,
                "orders_under_review": orders_under_review,
                "payments_pending": payments_pending,
                "products_active": Product.objects.filter(is_active=True).count(),
                "low_stock_count": len(low_stock),
            },
            "low_stock": low_stock[:20],
            "top_products": list(top_products),
            "recent_orders": recent,
            "status_breakdown": status_breakdown,
        })
