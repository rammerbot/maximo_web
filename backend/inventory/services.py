from django.db import transaction
from django.db.models import F
from django.core.exceptions import ValidationError
from .models import Stock, StockReservation, StockMovement


@transaction.atomic
def adjust_stock(*, product, delta, reason, actor):
    stock = Stock.objects.select_for_update().get(product=product)
    if stock.quantity + delta < 0:
        raise ValidationError("El ajuste dejaría inventario negativo.")
    stock.quantity = F("quantity") + delta
    stock.version = F("version") + 1
    stock.save(update_fields=["quantity", "version", "updated_at"])
    stock.refresh_from_db()
    StockMovement.objects.create(
        product=product, quantity_delta=delta, reason=reason, actor=actor
    )
    return stock


@transaction.atomic
def reserve_stock(*, product, order, quantity, expires_at):
    """Create reservation and update materialised reserved_quantity."""
    stock = Stock.objects.select_for_update().get(product=product)
    available = stock.quantity - stock.reserved_quantity
    if available < quantity:
        raise ValidationError(
            f"Existencia insuficiente para {product.name}. Disponible: {available}"
        )
    reservation = StockReservation.objects.create(
        product=product, order=order, quantity=quantity, expires_at=expires_at
    )
    stock.reserved_quantity = F("reserved_quantity") + quantity
    stock.version = F("version") + 1
    stock.save(update_fields=["reserved_quantity", "version", "updated_at"])
    return reservation


@transaction.atomic
def release_reservations(*, order, reason="Liberación de reserva"):
    """Release all active reservations of an order and update materialised quantity."""
    reservations = list(
        StockReservation.objects.select_for_update()
        .filter(order=order, is_active=True)
        .select_related("product")
    )
    for reservation in reservations:
        stock = Stock.objects.select_for_update().get(product=reservation.product)
        stock.reserved_quantity = F("reserved_quantity") - reservation.quantity
        stock.version = F("version") + 1
        stock.save(update_fields=["reserved_quantity", "version", "updated_at"])
        reservation.is_active = False
        reservation.save(update_fields=["is_active"])
    return len(reservations)


@transaction.atomic
def confirm_sale(*, order, actor):
    """
    Convert active reservations into actual stock deduction.
    Validates availability again inside the transaction.
    """
    reservations = list(
        StockReservation.objects.select_for_update()
        .filter(order=order, is_active=True)
        .select_related("product")
    )
    if not reservations:
        raise ValidationError("No hay reservas activas para este pedido.")

    for reservation in reservations:
        stock = Stock.objects.select_for_update().get(product=reservation.product)
        if stock.quantity < reservation.quantity:
            raise ValidationError(
                f"Inventario inconsistente para {reservation.product.name}; "
                "requiere intervención administrativa."
            )
        stock.quantity = F("quantity") - reservation.quantity
        stock.reserved_quantity = F("reserved_quantity") - reservation.quantity
        stock.version = F("version") + 1
        stock.save(update_fields=["quantity", "reserved_quantity", "version", "updated_at"])
        StockMovement.objects.create(
            product=reservation.product,
            quantity_delta=-reservation.quantity,
            reason="Venta aprobada",
            reference=f"ORDER-{order.pk}",
            actor=actor,
        )
        reservation.is_active = False
        reservation.save(update_fields=["is_active"])
    return len(reservations)
