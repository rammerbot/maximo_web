from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.conf import settings
from cart.models import Cart
from inventory.models import Stock
from inventory.services import reserve_stock, release_reservations
from .models import Order, OrderItem, OrderStatusHistory
from core.models import ExchangeRate
from core.services import ensure_current_rate
from accounts.models import Address
import logging

logger = logging.getLogger("sales")


@transaction.atomic
def checkout(*, user, currency, delivery_method, address_id=None, delivery_address=None, idempotency_key=None):
    if idempotency_key:
        existing = Order.objects.filter(idempotency_key=idempotency_key, customer=user).first()
        if existing:
            logger.info("Idempotent checkout hit for key=%s order=%s", idempotency_key, existing.pk)
            return existing

    cart = Cart.objects.select_for_update().filter(user=user).first()
    if not cart or not cart.items.exists():
        raise ValidationError("El carrito está vacío.")

    try:
        rate = ensure_current_rate()
    except Exception as exc:
        raise ValidationError(
            "No hay una tasa BCV vigente. Ejecute seed_demo o configure BCV: " + str(exc)
        )

    address_text = (delivery_address or "").strip()
    if delivery_method == Order.Delivery.SHIPPING:
        if address_id:
            address = Address.objects.filter(pk=address_id, user=user).first()
            if not address:
                raise ValidationError("Selecciona una dirección de envío válida.")
            address_text = (
                f"{address.recipient}, {address.phone}, {address.address_line}, "
                f"{address.city}, {address.state}"
            )
        elif not address_text:
            raise ValidationError("Indica la dirección de envío.")

    items = list(cart.items.select_related("product").order_by("product_id"))
    max_qty = getattr(settings, "MAX_CART_ITEM_QUANTITY", 50)

    # Lock stocks in stable order
    product_ids = [i.product_id for i in items]
    stocks = {
        s.product_id: s
        for s in Stock.objects.select_for_update()
        .filter(product_id__in=product_ids)
        .order_by("product_id")
    }

    for item in items:
        if item.quantity > max_qty:
            raise ValidationError(
                f"Cantidad máxima por ítem es {max_qty}. Producto: {item.product.name}"
            )
        stock = stocks.get(item.product_id)
        if not stock:
            raise ValidationError(f"Producto sin registro de inventario: {item.product.name}")
        available = stock.quantity - stock.reserved_quantity
        if available < item.quantity:
            raise ValidationError(
                f"Existencia insuficiente para {item.product.name}. Disponible: {available}"
            )

    subtotal_usd = sum((i.product.price_usd * i.quantity for i in items), Decimal("0"))
    total = (
        subtotal_usd
        if currency == "USD"
        else (subtotal_usd * rate.ves_per_unit).quantize(Decimal("0.01"))
    )

    deadline_hours = getattr(settings, "ORDER_PROOF_DEADLINE_HOURS", 6)
    order = Order.objects.create(
        customer=user,
        currency=currency,
        delivery_method=delivery_method,
        delivery_address=address_text,
        subtotal=total,
        total=total,
        exchange_rate=rate,
        exchange_rate_value=rate.ves_per_unit,
        exchange_rate_effective_date=rate.effective_date,
        proof_deadline=timezone.now() + timedelta(hours=deadline_hours),
        idempotency_key=idempotency_key or None,
    )

    for item in items:
        unit = (
            item.product.price_usd
            if currency == "USD"
            else (item.product.price_usd * rate.ves_per_unit).quantize(Decimal("0.01"))
        )
        OrderItem.objects.create(
            order=order,
            product=item.product,
            sku_snapshot=item.product.sku,
            name_snapshot=item.product.name,
            quantity=item.quantity,
            unit_price_snapshot=unit,
            line_total=unit * item.quantity,
        )
        reserve_stock(
            product=item.product,
            order=order,
            quantity=item.quantity,
            expires_at=order.proof_deadline,
        )

    OrderStatusHistory.objects.create(
        order=order,
        new_status=order.status,
        note="Pedido creado y stock reservado.",
        actor=user,
    )
    cart.items.all().delete()
    logger.info("Checkout completed order=%s user=%s", order.pk, user.pk)
    return order


@transaction.atomic
def cancel_order(*, order, actor=None, note="Cancelación"):
    """Cancel order and always release reservations."""
    if order.status == Order.Status.CANCELLED:
        return order
    if order.status in (Order.Status.COMPLETED,):
        raise ValidationError("No se puede cancelar un pedido completado.")

    release_reservations(order=order, reason=note)
    order.transition_to(Order.Status.CANCELLED, actor=actor, note=note)
    order.cancelled_at = timezone.now()
    order.save(update_fields=["cancelled_at", "updated_at"])
    logger.info("Order cancelled order=%s", order.pk)
    return order
