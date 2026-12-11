from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from .models import EmailNotification
def enqueue_email(event,payload):
    from .tasks import send_notification
    order_id=payload.get("order_id")
    recipient=settings.SELLER_NOTIFICATION_EMAIL if event=="SELLER_PAYMENT_REVIEW" else payload.get("customer_email")
    if not recipient and order_id:
        from sales.models import Order
        order=Order.objects.select_related("customer").filter(pk=order_id).first()
        if order: recipient=order.customer.email
    if not recipient: return None
    subject,body=render_event(event,payload)
    notification=EmailNotification.objects.create(event=event,recipient=recipient,subject=subject,body=body)
    transaction.on_commit(lambda: send_notification.delay(notification.pk))
    return notification
def render_event(event,payload):
    from sales.models import Order
    order=Order.objects.select_related("customer").prefetch_related("items__product").filter(pk=payload.get("order_id")).first()
    if not order: return ("Notificación de tienda","Se produjo un evento en la tienda.")
    lines=[f"Pedido #{order.pk}",f"Cliente: {order.customer.get_full_name()} ({order.customer.email})",
           f"Estado: {order.status}",f"Entrega: {order.delivery_method}",f"Total: {order.total} {order.currency}","Artículos:"]
    lines += [f"- {i.name_snapshot} / SKU {i.sku_snapshot} x{i.quantity}: {i.line_total}" for i in order.items.all()]
    if event=="SELLER_PAYMENT_REVIEW":
        from .models import EmailNotification
        from payments.models import Payment
        p=Payment.objects.filter(pk=payload.get("payment_id")).first()
        if p: lines += [f"Banco: {p.bank}",f"Referencia: {p.reference}",f"Importe: {p.amount} {p.currency}","Verificar ingreso real antes de aprobar."]
        subject=f"Pago pendiente de verificación — Pedido #{order.pk}"
    else:
        subject=f"Actualización de pedido #{order.pk}"
        lines.append(f"Evento: {event}")
    return subject,"\n".join(lines)
