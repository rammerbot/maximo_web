# Docker – Inversiones Maximiliano 2024

Se entregan **dos archivos** de Docker Compose según el entorno:

| Archivo | Entorno | Uso típico |
|---------|---------|------------|
| `docker-compose.dev.yml` | **Windows / Mac** (desarrollo local) | Hot-reload, puertos expuestos, `runserver` |
| `docker-compose.ubuntu.yml` | **Ubuntu Server** (desarrollo / staging / deploy) | Gunicorn, red interna, límites de recursos, `restart: always` |

---

## 1. Desarrollo en Windows

```powershell
# Desde la carpeta del backend
cp .env.example .env
# Edita .env (SECRET_KEY, DB_PASSWORD, etc.)

docker compose -f docker-compose.dev.yml up --build
```

- Código montado como volumen → cambios se reflejan al instante.
- Postgres y Redis expuestos en `localhost:5432` y `localhost:6379` (útil para DBeaver / RedisInsight).
- Comando: `runserver` (auto-reload).
- Worker con concurrencia baja (1).

Comandos útiles:

```powershell
docker compose -f docker-compose.dev.yml exec web python manage.py createsuperuser
docker compose -f docker-compose.dev.yml exec web python manage.py makemigrations
docker compose -f docker-compose.dev.yml logs -f web
docker compose -f docker-compose.dev.yml down
```

---

## 2. Ubuntu (desarrollo / staging / deploy)

```bash
cp .env.example .env
# Edita .env → ENVIRONMENT=staging  o  production
# DEBUG=False, SECRET_KEY fuerte, etc.

docker compose -f docker-compose.ubuntu.yml up --build -d
```

Características:
- **Gunicorn** (3 workers + 2 threads)
- Red interna (`maximiliano_net`) – Postgres no se expone al host
- `restart: always`
- Límites de CPU/memoria
- Volúmenes nombrados persistentes
- `collectstatic` automático

Comandos útiles:

```bash
docker compose -f docker-compose.ubuntu.yml exec web python manage.py createsuperuser
docker compose -f docker-compose.ubuntu.yml logs -f web worker
docker compose -f docker-compose.ubuntu.yml restart web
docker compose -f docker-compose.ubuntu.yml down
```

---

## Notas importantes

1. **Nunca** uses el mismo archivo de volúmenes entre Windows y Ubuntu si los discos son diferentes (los nombres de volúmenes ya están separados: `_dev` vs sin sufijo).
2. En Ubuntu se recomienda poner **Nginx** o **Traefik** delante del puerto 8000.
3. Para producción real cambia `ENVIRONMENT=production` y configura `SENTRY_DSN`, `USE_S3`, etc.
4. El archivo `docker-compose.yml` original se mantiene como referencia compatible con el modo Ubuntu.
