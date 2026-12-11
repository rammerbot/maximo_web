# Documentación del Backend — Inversiones Maximiliano 2024

**Stack:** Django 5.2 · DRF · SimpleJWT · Celery · Redis · PostgreSQL 16

| Recurso | URL |
|---------|-----|
| API base | `http://localhost:8000/api/v1/` |
| Swagger | `http://localhost:8000/api/docs/` |
| Admin Django | `http://localhost:8000/admin/` |

---

## Arquitectura

```
Next.js  →  Django/DRF  →  PostgreSQL
                │
                ├── Redis (caché + Celery broker)
                ├── Celery worker
                └── Celery beat
```

### Apps

| App | Rol |
|-----|-----|
| accounts | Usuarios, roles, perfil, direcciones, vendedores |
| catalog | Categorías, marcas, productos |
| inventory | Stock, reservas, movimientos, ajustes |
| cart | Carrito por usuario |
| sales | Pedidos, checkout, estados |
| payments | Pagos y comprobantes privados |
| shipping | Envíos |
| notifications | Notificaciones / emails async |
| core | Tasa BCV, dashboard |
| audit | Bitácora de cambios |

---

## Roles

| Rol | Entrada frontend |
|-----|------------------|
| CUSTOMER | `/auth/login` |
| SELLER / ADMIN | `/admin/login` |

---

## Endpoints (resumen)

### Auth
- `POST /auth/register/` — registro cliente
- `POST /auth/token/` — JWT
- `POST /auth/token/refresh/`
- `GET|PATCH /auth/me/` — perfil (email/teléfono; nombre solo lectura)
- `POST /auth/change-password/`

### Catálogo
- `GET|POST /products/` — listar / crear (multipart con `image`)
- `GET|PATCH|DELETE /products/{id}/` — detalle / editar / suspender
- `POST /products/{id}/reactivate/`
- `POST /products/{id}/hard_delete/`
- `GET|POST /categories/` — listar / crear
- `PATCH|DELETE /categories/{id}/`
- `POST /categories/{id}/reactivate|hard_delete/`

### Carrito y ventas
- `GET|POST|PATCH|DELETE /cart/`
- `POST /orders/checkout/` — header opcional `Idempotency-Key`
- `GET /orders/` — mis pedidos
- `GET /seller/orders/` — panel seller
- `POST /seller/orders/{id}/status/`

### Pagos
- `POST /payments/proofs/` — multipart
- `GET /payments/proofs/{id}/file/`
- `GET /seller/payments/`
- `POST /seller/payments/{id}/approve|reject/`

### Admin / inventario
- `GET /admin/dashboard/`
- `GET /admin/stock/` · `GET /admin/stock/low/`
- `POST /admin/stock/{id}/adjust/`
- `GET /admin/stock-movements/`
- `GET|POST /admin/users/`
- `GET /admin/audit/`
- `GET /exchange-rate/current/`

---

## Flujo de compra

1. Carrito → **checkout** crea `Order` + reserva stock (6 h).
2. Cliente sube comprobante.
3. Seller **aprueba** → descuenta stock / **rechaza** → libera reserva.
4. Celery expira pedidos sin pago a tiempo.

Estados: `AWAITING_PROOF` → `UNDER_REVIEW` → `PAID` → `PREPARING` → `READY_PICKUP` → `SHIPPED` → `COMPLETED` (también `PAYMENT_REJECTED` / `CANCELLED`).

---

## Subida de imagen de producto

Enviar `multipart/form-data` (no JSON):

- Campos: `sku`, `name`, `category`, `price_usd`, `image` (archivo), etc.
- El cliente Axios **no** debe forzar `Content-Type: application/json` cuando el body es `FormData`.

---

## Comandos

```bash
python manage.py migrate
python manage.py seed_demo
python manage.py seed_demo --reset
python manage.py set_role usuario ADMIN
python manage.py createsuperuser
```

---

## Diagrama ER

Archivo Mermaid: [`database-er.mmd`](./database-er.mmd) — abrir en https://mermaid.live

Swagger completo: http://localhost:8000/api/docs/


## Tasa BCV

- Modelo `ExchangeRate` con flag `is_current`.
- `GET /api/v1/exchange-rate/current/` usa `core.services.ensure_current_rate`.
- En DEBUG/stub crea tasa fallback (~36.50) si no hay registros.
- El checkout **siempre** asocia la tasa al pedido (USD o VES).
- Producción: configurar `BCV_RATE_PROVIDER=official` y Celery beat `fetch_bcv_rate`.
