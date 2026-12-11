# Inversiones Maximiliano 2024 — Backend

Backend modular para tienda de repuestos de motocicletas. Django + DRF + PostgreSQL + Celery/Redis.

## Alcance implementado
- Registro/login JWT, perfil y direcciones.
- Roles CUSTOMER, SELLER y ADMIN.
- Cédula y nombre protegidos en perfil; la corrección de cédula se realiza desde administración.
- Catálogo, categorías, marcas, compatibilidad por motocicleta y años.
- Inventario, ajustes y movimientos auditables.
- Carrito persistente, creación de pedidos y reserva transaccional de existencias.
- Monedas USD/VES y snapshot de tasa BCV aplicado al pedido.
- Plazo de seis horas para presentar comprobante.
- Comprobante privado (almacenamiento local fuera del directorio estático; acceso mediante endpoint autenticado).
- Revisión manual de pago, aprobación/rechazo por vendedor.
- Aprobación de pago descuenta inventario y registra movimientos dentro de una transacción.
- Si no se carga comprobante en seis horas, expira el pedido y se libera reserva.
- Si se carga a tiempo, el pedido pasa a revisión y la reserva queda retenida.
- Notificaciones por email mediante Celery, con registro y reintentos.
- Envíos/retiro en tienda, estados de despacho.
- Historial de pedidos, auditoría, reportes básicos, alertas de stock.
- Consultas al dominio oficial BCV programadas 08:00, 13:00 y 18:00 hora Caracas.
- Pruebas automatizadas iniciales y Docker Compose para PostgreSQL/Redis.

## Requisitos
Python 3.12+, PostgreSQL 15+, Redis 7+.

## Inicio rápido — Docker
```bash
cp .env.example .env
docker compose up --build
```
Migraciones y superusuario:
```bash
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```
API: `http://localhost:8000/api/v1/`
Admin: `http://localhost:8000/admin/`

## Inicio local — Windows PowerShell
```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Crear DB PostgreSQL maximiliano_db y configurar .env
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```
En otras terminales:
```powershell
celery -A config worker -l info -P solo
celery -A config beat -l info
```

## Flujo de compra
1. Cliente registrado agrega productos a su carrito.
2. `POST /api/v1/orders/checkout/` crea el pedido y reserva stock durante seis horas.
3. Cliente presenta comprobante con banco, referencia, importe, moneda y archivo antes del vencimiento.
4. El pedido pasa a `UNDER_REVIEW`; el stock reservado no se libera automáticamente.
5. Se notifica al vendedor por correo con el resumen del pedido y datos del pago.
6. Vendedor revisa y aprueba o rechaza. La aprobación confirma pago, descuenta stock físico y registra movimientos.
7. Vendedor actualiza preparación, despacho y entrega o retiro.

## BCV — importante
Las consultas se ejecutan a las 08:00, 13:00 y 18:00 en `America/Caracas`. Son intentos de consulta; no se presupone que existan tres publicaciones diarias. Se guarda fecha de vigencia y momento de captura. El adaptador consulta `https://www.bcv.org.ve/` y falla de forma cerrada si no puede identificar tasa y fecha de vigencia inequívocamente. El parser HTML debe comprobarse contra la página real antes de activar en producción. No se usa proveedor tercero ni se inventa tasa. Si el BCV no responde, se conserva la última tasa válida y queda un registro de fallo.

Configurar `BCV_RATE_PROVIDER=official` solo después de verificar el parser oficial en el entorno de despliegue. `stub` es el valor seguro por defecto.

## Seguridad / producción
- Cambiar `SECRET_KEY`, credenciales y `DEBUG=False`.
- Configurar HTTPS, `ALLOWED_HOSTS`, CORS/CSRF y SMTP.
- Configurar almacenamiento privado persistente para comprobantes y respaldos.
- No exponer `MEDIA_ROOT` mediante Nginx.
- Definir política de retención y protección de datos personales.
- Validar el flujo con pasarela bancaria real si se incorpora; este sistema usa comprobación manual.
- Revisar legislación fiscal venezolana y requisitos de facturación antes de emitir documentos fiscales.
- Ejecutar pruebas de integración, concurrencia, carga y seguridad antes de producción.

## Comandos útiles
```bash
python manage.py test
python manage.py check
python manage.py makemigrations
python manage.py migrate
```
