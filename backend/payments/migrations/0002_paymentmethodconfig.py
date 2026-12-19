from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="PaymentMethodConfig",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("method_type", models.CharField(choices=[("PAGO_MOVIL", "Pago móvil"), ("TRANSFERENCIA", "Transferencia bancaria"), ("ZELLE", "Zelle"), ("BINANCE", "Binance (USDT)")], db_index=True, max_length=20)),
                ("currency", models.CharField(choices=[("USD", "USD"), ("VES", "VES")], db_index=True, max_length=3)),
                ("label", models.CharField(help_text="Nombre visible para el cliente", max_length=120)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("sort_order", models.PositiveSmallIntegerField(default=0)),
                ("bank_name", models.CharField(blank=True, max_length=120)),
                ("account_number", models.CharField(blank=True, help_text="Cuenta, teléfono o wallet", max_length=80)),
                ("account_holder", models.CharField(blank=True, max_length=180)),
                ("document_id", models.CharField(blank=True, help_text="Cédula / RIF", max_length=40)),
                ("phone", models.CharField(blank=True, max_length=40)),
                ("email", models.EmailField(blank=True, max_length=254)),
                ("extra_instructions", models.TextField(blank=True, help_text="Instrucciones adicionales (red Binance, notas, etc.)")),
                ("reference_hint", models.CharField(blank=True, default="Número de referencia de la transacción", max_length=200)),
                ("qr_image", models.ImageField(blank=True, help_text="Código QR para facilitar el pago", null=True, upload_to="payment_methods/qr/%Y/%m/")),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "verbose_name": "Método de pago",
                "verbose_name_plural": "Métodos de pago",
                "ordering": ["sort_order", "method_type", "currency"],
                "unique_together": {("method_type", "currency")},
            },
        ),
    ]
