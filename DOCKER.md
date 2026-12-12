# Docker — Inversiones Maximiliano 2024

## Modelo de variables de entorno (recomendado)

```
maximiliano_full/
├── .env                  ← leído por Docker Compose (${DB_PASSWORD}, etc.)
├── .env.example
├── backend/
│   ├── .env              ← settings de Django (SECRET_KEY, email, BCV…)
│   └── .env.example
└── frontend/
    └── .env.local.example
```

### Regla de oro

| Variable        | Dónde se define        | Quién la usa                          |
|-----------------|------------------------|---------------------------------------|
| `DB_NAME`       | `.env` (raíz)          | Postgres + backend/worker/beat        |
| `DB_USER`       | `.env` (raíz)          | Postgres + backend/worker/beat        |
| `DB_PASSWORD`   | `.env` (raíz)          | Postgres + backend/worker/beat        |
| `SECRET_KEY`    | `backend/.env`         | Solo Django                           |
| `EMAIL_*`       | `backend/.env`         | Solo Django                           |
| `BCV_*`         | `backend/.env`         | Solo Django                           |
| `NEXT_PUBLIC_*` | `.env` (raíz)          | Frontend                              |

En los `docker-compose.*.yml` las variables `DB_*` se **inyectan explícitamente** en backend/worker/beat mediante la sección `environment:`.  
Eso garantiza que, aunque `backend/.env` tenga otro valor, **siempre prevalece la contraseña del `.env` raíz** (la misma que usa Postgres).

Así se evita el error clásico:
`FATAL: password authentication failed for user "postgres"`

---

## Desarrollo (Windows / Mac)

```powershell
# 1. Variables compartidas
copy .env.example .env

# 2. Variables de Django
cd backend
copy .env.example .env
# (opcional) editar SECRET_KEY
cd ..

# 3. Primera vez o si cambiaste la contraseña de la DB
docker compose -f docker-compose.dev.yml down -v

# 4. Levantar
docker compose -f docker-compose.dev.yml up --build
```

| Servicio   | URL |
|------------|-----|
| Frontend   | http://localhost:3000 |
| Backend    | http://localhost:8000 |
| Admin      | http://localhost:8000/admin/ |
| API Docs   | http://localhost:8000/api/docs/ |

---

## Ubuntu (staging / producción)

```bash
cp .env.example .env
nano .env
# → DB_PASSWORD=<contraseña-fuerte>
# → NEXT_PUBLIC_API_URL=https://api.tudominio.com/api/v1

cp backend/.env.example backend/.env
nano backend/.env
# → SECRET_KEY=<clave-larga-aleatoria>
# → ENVIRONMENT=production
# → DEBUG=False
# → ALLOWED_HOSTS=tudominio.com,api.tudominio.com
# → CORS_ALLOWED_ORIGINS=https://tudominio.com

docker compose -f docker-compose.ubuntu.yml up --build -d

# Tras el primer arranque:
docker compose -f docker-compose.ubuntu.yml exec backend python manage.py createsuperuser
docker compose -f docker-compose.ubuntu.yml exec backend python manage.py refresh_bcv_rate
docker compose -f docker-compose.ubuntu.yml exec backend python manage.py seed_demo   # opcional

```

---

## Cambiar la contraseña de la base de datos

1. Edita **solo** el `.env` de la raíz (`DB_PASSWORD=nueva`).
2. Recrea el volumen (desarrollo):

```bash
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up --build
```

En producción no se usa `-v` (se perderían datos). Hay que cambiar la contraseña dentro de Postgres y actualizar el `.env`.

---

## Seguridad

- Los archivos `.env` y `backend/.env` están en `.gitignore`.
- Nunca subas secretos al repositorio.
- En producción usa contraseñas fuertes y, idealmente, un secrets manager.


## Volúmenes (producción)

| Volumen | Ruta en contenedor | Contenido |
|---------|-------------------|-----------|
| `postgres_data` | `/var/lib/postgresql/data` | Base de datos |
| `redis_data` | `/data` | Redis AOF |
| `private_media` | `/app/private_media` | Comprobantes de pago (privados) |
| `media_data` | `/app/media` | Imágenes de productos |
| `static_files` | `/app/staticfiles` | Static de Django |

**Importante:** sin estos volúmenes los archivos subidos se pierden al recrear contenedores.
