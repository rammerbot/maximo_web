"""
Carga categorías y productos de demostración para pruebas.

Uso:
  python manage.py seed_demo
  python manage.py seed_demo --reset   # borra productos/categorías demo previos y vuelve a crear
"""
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from catalog.models import Category, Brand, Product
from inventory.models import Stock
from django.utils import timezone
from datetime import date


CATEGORIES = [
    "Motor",
    "Transmisión",
    "Frenos",
    "Eléctrico",
    "Suspensión",
    "Accesorios",
]

BRANDS = [
    "NGK",
    "Motul",
    "Brembo",
    "YSS",
    "DID",
    "Bosch",
    "Maximiliano",
]

# sku, name, category, brand, price, cost, stock, min_stock, description
PRODUCTS = [
    ("FIL-ACE-001", "Filtro de aceite universal 125-150cc", "Motor", "Maximiliano", "4.50", "2.20", 40, 5,
     "Filtro de aceite compatible con motos 125 a 150cc. Cambio recomendado cada 3.000 km."),
    ("BUJ-NGK-CPR", "Bujía NGK CPR8EA-9", "Motor", "NGK", "6.90", "3.50", 60, 10,
     "Bujía de iridio/estándar NGK para motores monocilíndricos. Mejora el arranque en frío."),
    ("ACE-MOT-10W", "Aceite Motul 7100 10W-40 1L", "Motor", "Motul", "14.50", "9.00", 25, 5,
     "Aceite 100% sintético 4T. Ideal para motores de alto rendimiento."),
    ("KIT-TRA-428", "Kit de arrastre 428 15/42", "Transmisión", "DID", "28.00", "16.00", 15, 3,
     "Kit piñón, corona y cadena 428. Incluye retenes. Para 125-200cc."),
    ("CAD-DID-428", "Cadena DID 428H 120 eslabones", "Transmisión", "DID", "18.00", "10.50", 20, 4,
     "Cadena reforzada con retenes. Alta durabilidad en uso urbano."),
    ("DIS-FRE-220", "Disco de freno delantero 220mm", "Frenos", "Brembo", "32.00", "18.00", 12, 2,
     "Disco ventilado 220mm. Compatible con varias líneas japonesas."),
    ("PAS-FRE-SEM", "Pastillas de freno delanteras semi-metálicas", "Frenos", "Brembo", "9.50", "4.80", 35, 6,
     "Pastillas semi-metálicas con buen mordiente y baja generación de polvo."),
    ("LIQ-FRE-DOT4", "Líquido de frenos DOT 4 500ml", "Frenos", "Motul", "7.20", "3.90", 30, 5,
     "Líquido DOT 4 de alto punto de ebullición. Para sistemas hidráulicos."),
    ("BAT-BOS-12V", "Batería Bosch 12V 7Ah", "Eléctrico", "Bosch", "42.00", "28.00", 10, 2,
     "Batería libre de mantenimiento 12V 7Ah. Lista para instalar."),
    ("FOC-LED-H4", "Foco LED H4 blanco 6000K", "Eléctrico", "Maximiliano", "15.00", "7.50", 22, 4,
     "Kit LED H4 plug & play. Mayor visibilidad nocturna."),
    ("REL-FLA-LED", "Relé intermitente LED universal", "Eléctrico", "Maximiliano", "5.50", "2.10", 28, 5,
     "Evita el parpadeo rápido al instalar direccionales LED."),
    ("AMO-YSS-300", "Amortiguador trasero YSS 300mm", "Suspensión", "YSS", "55.00", "35.00", 8, 2,
     "Amortiguador regulable en precarga. Mejora estabilidad en curva."),
    ("RES-DIR-STD", "Juego de direccionales estándar 4 pcs", "Accesorios", "Maximiliano", "11.00", "5.00", 18, 3,
     "Juego completo delantero/trasero. Bombillos incluidos."),
    ("CUB-ASI-NEG", "Cubre asiento antideslizante negro", "Accesorios", "Maximiliano", "8.90", "3.80", 16, 3,
     "Funda elástica antideslizante. Fácil instalación."),
    ("ESP-RET-CRO", "Espejo retrovisor cromado par", "Accesorios", "Maximiliano", "12.50", "6.00", 14, 3,
     "Par de espejos cromados rosca 8mm. Universal."),
    ("MAN-LLE-ALU", "Manillar deportivo aluminio negro", "Accesorios", "Maximiliano", "22.00", "11.00", 9, 2,
     "Manillar de aluminio anodizado. Ligero y resistente."),
    # low stock for testing alerts
    ("JUN-CAB-150", "Junta de culata 150cc", "Motor", "Maximiliano", "3.80", "1.50", 2, 5,
     "Junta de culata para motores 150cc. Stock bajo de prueba."),
    ("TEN-CAD-AUT", "Tensor de cadena automático", "Transmisión", "DID", "9.90", "4.20", 1, 3,
     "Tensor automático de cadena. Producto con stock crítico para demo."),
]


class Command(BaseCommand):
    help = "Crea categorías, marcas y productos de demostración con stock"

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Elimina productos/categorías/marcas existentes del seed y los recrea",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            self.stdout.write("Eliminando datos demo previos...")
            skus = [p[0] for p in PRODUCTS]
            Product.objects.filter(sku__in=skus).delete()
            # no borramos todas las categorías por si el usuario creó las suyas

        cat_map = {}
        for name in CATEGORIES:
            slug = slugify(name)
            cat, created = Category.objects.get_or_create(
                slug=slug,
                defaults={"name": name, "is_active": True},
            )
            if not created and not cat.is_active:
                cat.is_active = True
                cat.save(update_fields=["is_active"])
            cat_map[name] = cat
            self.stdout.write(f"  Categoría: {cat.name} ({'nueva' if created else 'ok'})")

        brand_map = {}
        for name in BRANDS:
            brand, created = Brand.objects.get_or_create(
                name=name,
                defaults={"is_active": True},
            )
            brand_map[name] = brand
            self.stdout.write(f"  Marca: {brand.name} ({'nueva' if created else 'ok'})")

        created_n = updated_n = 0
        for sku, name, cat_name, brand_name, price, cost, stock_qty, min_qty, desc in PRODUCTS:
            product, created = Product.objects.update_or_create(
                sku=sku,
                defaults={
                    "name": name,
                    "description": desc,
                    "category": cat_map[cat_name],
                    "brand": brand_map.get(brand_name),
                    "price_usd": Decimal(price),
                    "cost_usd": Decimal(cost),
                    "is_active": True,
                },
            )
            stock, _ = Stock.objects.get_or_create(
                product=product,
                defaults={
                    "quantity": stock_qty,
                    "reserved_quantity": 0,
                    "minimum_quantity": min_qty,
                },
            )
            if not _:
                stock.quantity = stock_qty
                stock.minimum_quantity = min_qty
                stock.reserved_quantity = 0
                stock.save()
            if created:
                created_n += 1
            else:
                updated_n += 1
            self.stdout.write(
                f"  Producto {sku}: stock={stock_qty} ({'creado' if created else 'actualizado'})"
            )

        # Tasa BCV oficial (sin valores inventados)
        try:
            from core.services import refresh_official_rate
            rate_obj = refresh_official_rate()
            self.stdout.write(self.style.SUCCESS(
                f"  Tasa BCV oficial: {rate_obj.ves_per_unit} VES/USD · vigencia {rate_obj.effective_date}"
            ))
        except Exception as exc:
            self.stdout.write(self.style.WARNING(
                f"  No se pudo obtener tasa BCV oficial: {exc}. "
                "Ejecute después: python manage.py refresh_bcv_rate"
            ))

        

        self.stdout.write(self.style.SUCCESS(
            f"\nListo: {created_n} creados, {updated_n} actualizados. "
            f"Total productos demo: {len(PRODUCTS)}. "
            f"Categorías: {len(CATEGORIES)}."
        ))
        self.stdout.write("Abre http://localhost:3000/productos para probar el catálogo.")
