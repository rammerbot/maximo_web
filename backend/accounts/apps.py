from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "accounts"

    def ready(self):
        from django.contrib.auth import get_user_model
        from django.db.models.signals import post_save

        User = get_user_model()

        def ensure_admin_role(sender, instance, **kwargs):
            # Superusuarios / staff siempre se tratan como ADMIN en el dominio de la app
            if instance.is_superuser and instance.role != User.Role.ADMIN:
                User.objects.filter(pk=instance.pk).update(role=User.Role.ADMIN)

        post_save.connect(ensure_admin_role, sender=User, weak=False)
