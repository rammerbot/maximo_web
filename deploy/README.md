# Despliegue del parche de lanzamiento

## Contenido

- `nginx/*.conf` — front con headers de seguridad + API con `limit_req`
- `backend/payments/` — Permission + validación de archivos de comprobante
- `backend/tests/test_idor.py` — Tests IDOR/BOLA

## 1. Nginx

```bash
# Fragmento global (una vez)
sudo nano /etc/nginx/nginx.conf
# Pegar el contenido de nginx_http_snippet.conf dentro de http { }

# Sites
sudo cp deploy/nginx/maximiliano2024.com.conf /etc/nginx/sites-available/
sudo cp deploy/nginx/api.maximiliano2024.com.conf /etc/nginx/sites-available/
# Ajusta rutas SSL (certbot) y allow de /admin/
sudo nginx -t && sudo systemctl reload nginx
```

## 2. Backend

```bash
cd /webapps/maximo_web
# Copia el código actualizado del zip
docker compose -f docker-compose.ubuntu.yml build backend --no-cache
docker compose -f docker-compose.ubuntu.yml up -d --force-recreate backend

# Tests (opcional, con DB de test)
docker compose -f docker-compose.ubuntu.yml exec backend python manage.py test tests.test_idor tests.test_checkout
```

## 3. Verificar

```bash
curl -sI https://maximiliano2024.com/ | grep -i strict-transport
curl -sI https://api.maximiliano2024.com/api/v1/products/ | head -5
# Disparar varios login rápidos debe acabar en 429 tras el límite
```
