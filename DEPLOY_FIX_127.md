# Fix: Gunicorn escuchando en 127.0.0.1 (502 / CORS falso)

## Causa
Si el `command` de Docker Compose pasaba a `sh -c` un script con saltos de línea, el shell cortaba el comando en:

  gunicorn config.wsgi:application

y **no aplicaba** `--bind 0.0.0.0:8000`. Gunicorn usaba el default `127.0.0.1:8000`.
Nginx en el host (puerto 8100) recibía connection reset → 502 → el navegador reportaba CORS.

## Solución en este paquete
- `backend/entrypoint.sh`: migrate + collectstatic + `gunicorn --bind 0.0.0.0:8000`
- `backend/Dockerfile`: ENTRYPOINT el script; usuario con home (`-m`)
- `docker-compose.ubuntu.yml`: backend sin command multilínea; worker/beat con `RUN_MIGRATIONS=0`

## Despliegue
```bash
cd /webapps/maximo_web
# Sustituye archivos de este zip (o el repo completo)
docker compose -f docker-compose.ubuntu.yml build backend worker beat --no-cache
docker compose -f docker-compose.ubuntu.yml up -d --force-recreate backend worker beat

sleep 15
docker logs --tail 20 max_backend
# Debe decir: Listening at: http://0.0.0.0:8000

curl -sI http://127.0.0.1:8100/api/v1/exchange-rate/current/
curl -sI https://api.maximiliano2024.com/api/v1/exchange-rate/current/
```

## .env (alineación DB)
Raíz y `backend/.env` deben usar el **mismo** DB_NAME, DB_USER, DB_PASSWORD que el volumen de Postgres.

Nginx API: `proxy_pass http://127.0.0.1:8100;` con BACKEND_PORT=8100.

## SSL redirect detrás de nginx (301 en bucle)

En `backend/config/settings.py` (production/staging):

```python
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
```

Nginx debe enviar `proxy_set_header X-Forwarded-Proto $scheme;`.

Comprobar:
```bash
curl -sI https://api.maximiliano2024.com/api/v1/exchange-rate/current/
# Esperado: HTTP/1.1 200 (no 301 a la misma URL)
```
