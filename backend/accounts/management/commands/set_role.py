from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth import get_user_model

User = get_user_model()


class Command(BaseCommand):
    help = "Asigna rol ADMIN|SELLER|CUSTOMER a un usuario (por username o email)"

    def add_arguments(self, parser):
        parser.add_argument("user", type=str, help="username o email")
        parser.add_argument("role", type=str, choices=["ADMIN", "SELLER", "CUSTOMER"])

    def handle(self, *args, **options):
        q = options["user"]
        role = options["role"]
        User = get_user_model()
        user = User.objects.filter(username=q).first() or User.objects.filter(email=q).first()
        if not user:
            raise CommandError(f"Usuario no encontrado: {q}")
        user.role = role
        if role == "ADMIN":
            user.is_staff = True
            user.is_superuser = True
        elif role == "SELLER":
            user.is_staff = True
            user.is_superuser = False
        else:
            user.is_staff = False
            user.is_superuser = False
        user.save()
        self.stdout.write(self.style.SUCCESS(f"{user.email} → role={user.role} staff={user.is_staff}"))
