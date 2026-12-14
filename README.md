# Inversiones Maximiliano 2024 — Monorepo

Tienda virtual de repuestos para motos.

```
maximiliano_full/
├── backend/                   # Django + DRF + Celery + PostgreSQL
├── frontend/                  # Next.js 15 + Tailwind
├── docs/
│   ├── BACKEND.md             # API, arquitectura, flujos
│   └── database-er.mmd        # Diagrama ER (Mermaid)
├── docker-compose.dev.yml     # Desarrollo Windows / Mac
├── docker-compose.ubuntu.yml  # Ubuntu staging / deploy
└── README.md
```

---

## Requisitos

- Docker + Docker Compose v2

---

## Arranque rápido (desarrollo)

```powershell
# 1. Variables
copy .env.example .env
cd backend
copy .env.example .env
cd ..

# 2. Levantar stack
docker compose -f docker-compose.dev.yml up --build

# 3. (Otra terminal) Datos demo: categorías, marcas, 18 productos, tasa BCV
docker compose -f docker-compose.dev.yml exec backend python manage.py seed_demo

# 4. Usuario administrador
docker compose -f docker-compose.dev.yml exec backend python manage.py createsuperuser
docker compose -f docker-compose.dev.yml exec backend python manage.py set_role TU_USUARIO ADMIN
```

| Servicio | URL |
|----------|-----|
| Tienda | http://localhost:3000 |
| Login cliente | http://localhost:3000/auth/login |
| Login admin | http://localhost:3000/admin/login |
| API | http://localhost:8000/api/v1/ |
| Swagger | http://localhost:8000/api/docs/ |
| Admin Django | http://localhost:8000/admin/ |

---

## Datos de demostración

```powershell
# Cargar / actualizar productos, categorías, marcas y tasa BCV demo
docker compose -f docker-compose.dev.yml exec backend python manage.py seed_demo

# Recrear productos demo desde cero
docker compose -f docker-compose.dev.yml exec backend python manage.py seed_demo --reset
```

Incluye:
- 6 categorías (Motor, Transmisión, Frenos, Eléctrico, Suspensión, Accesorios)
- Marcas (NGK, Motul, Brembo, YSS, DID, Bosch, Maximiliano)
- 18 productos con stock (2 con stock bajo para alertas)
- Tasa BCV de prueba (~36.50 VES/USD) para mostrar precios en bolívares

---

## Roles

| Rol | Cómo obtenerlo | Entrada |
|-----|----------------|---------|
| CUSTOMER | Registro en `/auth/register` | `/auth/login` |
| SELLER / ADMIN | `python manage.py set_role usuario ADMIN` | `/admin/login` |

```powershell
docker compose -f docker-compose.dev.yml exec backend python manage.py set_role admin@mail.com ADMIN
docker compose -f docker-compose.dev.yml exec backend python manage.py set_role vendedor SELLER
```

---

## Precios USD + VES

En catálogo, detalle y carrito se muestran **ambos** montos:
- **USD** (precio base del producto)
- **VES** = USD × tasa BCV vigente (`GET /api/v1/exchange-rate/current/`)

Si no hay tasa, ejecuta `seed_demo` o configura el proveedor BCV.

En desarrollo, el endpoint `/api/v1/exchange-rate/current/` y el checkout **crean automáticamente**
una tasa de respaldo si no existe ninguna (modo DEBUG / `BCV_RATE_PROVIDER=stub`).

```powershell
docker compose -f docker-compose.dev.yml exec backend python manage.py seed_demo
```

La tasa usada en el checkout se **congela en el pedido** (`exchange_rate_value`).

---

## Documentación

- **[docs/PROJECT.md](docs/PROJECT.md)** — guía completa (backend, frontend, BD, flujos) para developers
- [docs/BACKEND.md](docs/BACKEND.md) — API resumida
- [docs/database-er.mmd](docs/database-er.mmd) — diagrama ER
- [DOCKER.md](DOCKER.md) — entornos Docker

## Documentación

- [docs/BACKEND.md](docs/BACKEND.md) — endpoints, apps, flujo de compra
- [docs/database-er.mmd](docs/database-er.mmd) — diagrama ER ([mermaid.live](https://mermaid.live))
- [DOCKER.md](DOCKER.md) — variables de entorno y compose
- Swagger: http://localhost:8000/api/docs/

---

## Comandos útiles

```powershell
# Logs
docker compose -f docker-compose.dev.yml logs -f backend frontend

# Migraciones manuales
docker compose -f docker-compose.dev.yml exec backend python manage.py makemigrations
docker compose -f docker-compose.dev.yml exec backend python manage.py migrate

# Reinicio limpio de volúmenes (borra la DB)
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up --build
```

---

## Ubuntu (staging)

```bash
cp .env.example .env
# Editar DB_PASSWORD, NEXT_PUBLIC_API_URL, etc.
cp backend/.env.example backend/.env
# SECRET_KEY, DEBUG=False, ENVIRONMENT=staging|production

docker compose -f docker-compose.ubuntu.yml up --build -d
docker compose -f docker-compose.ubuntu.yml exec backend python manage.py seed_demo
```


## Paginación

Las listas del API usan `?page=` y `?page_size=` (máx. 100). El catálogo del frontend pide de 12 en 12.
