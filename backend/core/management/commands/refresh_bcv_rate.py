from django.core.management.base import BaseCommand, CommandError
from core.bcv import BCVRateError
from core.services import refresh_official_rate


class Command(BaseCommand):
    help = "Consulta la tasa oficial USD/VES en www.bcv.org.ve y la guarda como vigente"

    def handle(self, *args, **options):
        try:
            rate = refresh_official_rate()
        except BCVRateError as exc:
            raise CommandError(str(exc))
        self.stdout.write(
            self.style.SUCCESS(
                f"BCV OK: {rate.ves_per_unit} VES/USD · vigencia {rate.effective_date}"
            )
        )
