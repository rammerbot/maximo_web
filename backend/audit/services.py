from .models import AuditEvent
def log_event(*,actor,action,entity,entity_id="",details=None,ip=None):
    return AuditEvent.objects.create(actor=actor,action=action,entity=entity,entity_id=str(entity_id),
        details=details or {},ip_address=ip)
