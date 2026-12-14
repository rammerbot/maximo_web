# Documentación del proyecto — Inversiones Maximiliano 2024

Guía para desarrolladores (nivel junior en adelante). Explica **qué es el sistema**, **cómo está organizado** y **cómo fluyen los datos**.

---

## 1. ¿Qué es este proyecto?

Tienda virtual de **repuestos y accesorios para motos** orientada al mercado venezolano:

- Catálogo de productos con precios en **USD** y conversión a **VES** con la tasa oficial del **BCV**.
- Carrito y checkout con reserva de stock.
- Pago por transferencia / comprobante (no pasarela automática).
- Panel de **vendedor/admin** para verificar pagos, gestionar pedidos e inventario.
- Roles: **CUSTOMER**, **SELLER**, **ADMIN**.

### Stack técnico

| Capa | Tecnología |
|------|------------|
| Backend | Django 5 + Django REST Framework + SimpleJWT |
| Tareas | Celery + Redis (expirar pedidos, BCV, emails) |
| Base de datos | PostgreSQL 16 |
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind + Zustand |
| Infra | Docker Compose (dev y producción) |

---

## 2. Estructura del repositorio

```
maximiliano_full/
├── backend/                 # API Django
│   ├── accounts/            # Usuarios, roles, direcciones
│   ├── catalog/             # Categorías, marcas, productos
│   ├── inventory/           # Stock, reservas, movimientos
│   ├── cart/                # Carrito
│   ├── sales/               # Pedidos y checkout
│   ├── payments/            # Pagos y comprobantes
│   ├── shipping/            # Envíos
│   ├── core/                # Tasa BCV, health
│   ├── audit/               # Bitácora de cambios
│   ├── notifications/       # Emails async
│   └── config/              # settings, urls, celery, pagination
├── frontend/                # Next.js
│   ├── app/                 # Páginas (App Router)
│   ├── components/          # UI reutilizable
│   ├── lib/                 # api.ts, currency, hooks
│   ├── store/               # Zustand (auth, cart)
│   └── types/               # TypeScript
├── docs/                    # Esta documentación
├── docker-compose.dev.yml   # Desarrollo
└── docker-compose.ubuntu.yml# Producción / staging
```

---

## 3. Backend — cómo funciona

### 3.1 Autenticación

1. Login: `POST /api/v1/auth/token/` → devuelve `access` + `refresh` (JWT).
2. El frontend guarda los tokens en `localStorage` y envía:
   `Authorization: Bearer <access>`.
3. Si el access expira, se renueva con `POST /api/v1/auth/token/refresh/`.

**Roles** (`User.role`):

- `CUSTOMER` — compra en la tienda.
- `SELLER` — revisa pagos y pedidos (no ajusta inventario).
- `ADMIN` — administración completa (incluye inventario y vendedores).

### 3.2 Catálogo

- **Category**, **Brand**, **Product**.
- Productos públicos: solo `is_active=True`.
- Staff puede ver inactivos.
- Imágenes de producto en `MEDIA_ROOT` (volumen `media`).

### 3.3 Inventario

- Cada producto tiene un **Stock**: `quantity`, `reserved_quantity`, `minimum_quantity`, `version` (optimistic locking).
- Al hacer checkout se **reserva** stock (no se descuenta aún).
- Al **aprobar el pago** se confirma la venta y se descuenta.
- Si el pedido expira o se rechaza el pago, se **libera** la reserva.
- Solo **ADMIN** puede ajustar inventario manualmente.

### 3.4 Carrito y pedidos

1. El cliente agrega ítems al carrito (`/api/v1/cart/`).
2. **Checkout** crea un `Order` + `OrderItem` (precios en snapshot).
3. Se guarda la **tasa BCV** usada en el pedido.
4. Estado inicial: `AWAITING_PROOF` (plazo ~6 horas).
5. El cliente sube comprobante (banco, referencia, archivo).
6. El vendedor aprueba o rechaza.
7. Estados posibles: `UNDER_REVIEW` → `PAID` → `PREPARING` → … → `COMPLETED`.

### 3.5 Pagos y comprobantes

- Modelo `Payment`: banco, referencia, monto, moneda, estado.
- `PaymentProof`: archivo en **almacenamiento privado** (`private_media`), no público.
- Descarga solo con JWT: `GET /api/v1/payments/proofs/{id}/file/`.

### 3.6 Tasa BCV

- Se obtiene de `https://www.bcv.org.ve/` (sin valores inventados).
- Comando: `python manage.py refresh_bcv_rate`.
- Celery puede actualizarla periódicamente.
- El checkout **congela** la tasa en el pedido.

### 3.7 Paginación de la API

Todas las listas usan paginación:

```
GET /api/v1/products/?page=1&page_size=12
```

Respuesta:

```json
{
  "count": 40,
  "next": "http://.../products/?page=2",
  "previous": null,
  "results": [ ... ]
}
```

- Por defecto: 25 ítems.
- Máximo permitido: 100 (`SafePageNumberPagination`).

---

## 4. Frontend — cómo funciona

### 4.1 Rutas principales

| Ruta | Quién | Descripción |
|------|--------|-------------|
| `/` | Público | Inicio + categorías |
| `/productos` | Público | Catálogo paginado y filtros |
| `/productos/[id]` | Público | Detalle |
| `/categorias` | Público | Listado de categorías → filtra productos |
| `/carrito`, `/checkout` | Cliente | Compra |
| `/cuenta` | Cliente | Perfil, pedidos, subir comprobante |
| `/auth/login`, `/auth/register` | Público | Cliente |
| `/admin/login` | Staff | Entrada separada |
| `/admin/*` | Seller/Admin | Panel |

### 4.2 Estado global (Zustand)

- `store/auth.ts` — usuario y tokens.
- `store/cart.ts` — carrito sincronizado con la API.

### 4.3 Precios duales

Componente `DualPrice` + hook `useExchangeRate`:

- Muestra **USD** y **VES** (USD × tasa BCV).

### 4.4 TypeScript

- Tipos en `frontend/types/index.ts`.
- Los precios de la API pueden venir como `string` o `number` (Decimal de DRF).
- **Siempre** convertir a string en formularios: `String(p.price_usd ?? "0")`.
- Listas: usar `r.data.results` (paginado), no asumir array raíz.

### 4.5 Categorías

- Clic en categoría → `/productos?categoria=<id>`.
- El catálogo lee el query param y filtra con `?category=<id>` en la API.

---

## 5. Base de datos — entidades y relaciones

### 5.1 Diagrama (Mermaid)

```mermaid
erDiagram
    User ||--o| CustomerProfile : has
    User ||--o{ Address : has
    User ||--o{ Cart : owns
    User ||--o{ Order : places
    User ||--o{ AuditEvent : acts

    Category ||--o{ Product : contains
    Brand ||--o{ Product : brands
    Product ||--o| Stock : has
    Product ||--o{ CartItem : in
    Product ||--o{ OrderItem : snapped_in

    Cart ||--o{ CartItem : contains
    Order ||--o{ OrderItem : lines
    Order ||--o| Payment : paid_with
    Payment ||--o{ PaymentProof : proofs
    Order ||--o| Shipment : ships
    Order }o--|| ExchangeRate : uses_rate
```

Archivo editable: [`docs/database-er.mmd`](./database-er.mmd).

### 5.2 Tablas clave (resumen)

| Tabla | Idea simple |
|-------|-------------|
| `accounts_user` | Quién entra al sistema y con qué rol |
| `catalog_product` | Qué se vende (SKU, precio USD, categoría) |
| `inventory_stock` | Cuántas unidades hay / reservadas |
| `cart_cart` + `cart_item` | Carrito del cliente |
| `sales_order` + `order_item` | Pedido confirmado (copia de precios) |
| `payments_payment` | Datos bancarios del pago |
| `payments_paymentproof` | Archivo del comprobante |
| `core_exchangerate` | Histórico de tasas BCV |
| `audit_auditevent` | Quién cambió qué |

### 5.3 Integridad de stock (importante)

```
disponible = quantity - reserved_quantity
```

- Checkout ↑ `reserved_quantity`
- Pago aprobado ↓ `quantity` y ↓ `reserved_quantity`
- Expiración/rechazo ↓ `reserved_quantity`

---

## 6. Flujos de negocio (paso a paso)

### Compra

1. Cliente registra / inicia sesión.
2. Agrega productos al carrito.
3. Checkout (USD o VES, retiro o envío).
4. Sistema reserva stock y crea pedido.
5. Cliente sube comprobante (banco + referencia + archivo).
6. Vendedor verifica datos e imagen.
7. Aprueba → stock definitivo; o rechaza → cliente puede reintentar.

### Administración de catálogo

1. Admin crea categorías y productos (con marca obligatoria).
2. Sube foto del producto.
3. Ajusta stock solo si es ADMIN.
4. Todo cambio sensible queda en auditoría.

---

## 7. Entornos Docker

### Desarrollo

```bash
docker compose -f docker-compose.dev.yml up --build
```

Volúmenes: código montado en caliente, `media_dev`, `private_media_dev`.

### Producción (Ubuntu)

```bash
docker compose -f docker-compose.ubuntu.yml up --build -d
```

- Gunicorn (no runserver).
- `DEBUG=False`.
- Volúmenes persistentes para DB, media y comprobantes.
- Ver `DOCKER.md` y ejemplos de `.env` de producción.

---

## 8. Comandos útiles

```bash
# Migraciones
python manage.py migrate

# Datos demo (dev)
python manage.py seed_demo

# Tasa BCV oficial
python manage.py refresh_bcv_rate

# Rol de usuario
python manage.py set_role usuario ADMIN
```

---

## 9. Buenas prácticas para no romper el build

1. **TypeScript strict en formularios:** convertir siempre `String(...)` en campos de texto.
2. **Listas de API:** usar `data.results` y `data.count`.
3. **No hardcodear tasas BCV.**
4. **Comprobantes:** solo por endpoint autenticado.
5. **Paginación:** nunca pedir “todos” los productos sin `page_size` acotado.
6. Probar build de frontend antes de desplegar:
   ```bash
   cd frontend && npm run build
   ```

---

## 10. Dónde seguir leyendo

| Documento | Contenido |
|-----------|-----------|
| [BACKEND.md](./BACKEND.md) | Endpoints y arquitectura API |
| [database-er.mmd](./database-er.mmd) | Diagrama ER |
| [../README.md](../README.md) | Arranque rápido |
| [../DOCKER.md](../DOCKER.md) | Compose y variables |
| Swagger | `/api/docs/` en el backend en ejecución |
