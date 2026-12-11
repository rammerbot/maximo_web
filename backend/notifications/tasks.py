from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
from .models import EmailNotification
@shared_task(bind=True,max_retries=5,default_retry_delay=120)
def send_notification(self,notification_id):
    n=EmailNotification.objects.get(pk=notification_id)
    try:
        sent=send_mail(n.subject,n.body,settings.DEFAULT_FROM_EMAIL,[n.recipient],fail_silently=False)
        if sent:
            n.status="SENT"; n.sent_at=timezone.now(); n.attempts+=1; n.save()
            return True
        raise RuntimeError("El backend SMTP no confirmó envío.")
    except Exception as exc:
        n.attempts+=1; n.last_error=str(exc); n.status="FAILED"; n.save()
        raise self.retry(exc=exc)
