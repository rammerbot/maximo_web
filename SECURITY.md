# Seguridad — cambios aplicados

## Auditoría y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| `cost_usd` visible en API pública | Solo en `ProductSellerSerializer` (seller/admin autenticado) |
| Stock interno (`quantity`, `reserved`, `minimum`) público | Público: solo `available_quantity` + `in_stock` |
| Índice `/api/v1/` listaba rutas admin | Root público sin admin/seller; `SimpleRouter` |
| Swagger/OpenAPI abiertos | `/api/docs/`, `/api/schema/`, `/api/redoc/` requieren **IsAdminUser** |
| Login sin throttle dedicado | `ThrottledTokenObtainPairView` / refresh con scope `auth` |
| CORS vs redirects SSL | `CorsMiddleware` antes de `SecurityMiddleware` |
| Proxy HTTPS | `SECURE_PROXY_SSL_HEADER` + `USE_X_FORWARDED_HOST` |
| Registro con password débil | `validate_password` en registro |
| Throttles amplios | Tasas anon/user/auth más estrictas |
| `admin/users` para cualquier seller | Solo **IsAdmin** |

## Recomendaciones operativas (nginx)

1. Restringir Django Admin por IP si es posible:
   ```nginx
   location /admin/ {
       allow  TU.IP.OFICINA;
       deny all;
       proxy_pass http://127.0.0.1:8100;
       ...
   }
   ```
2. Rotar `SECRET_KEY` y passwords si se expusieron.
3. Rebuild backend tras desplegar estos cambios:
   ```bash
   docker compose -f docker-compose.ubuntu.yml build backend --no-cache
   docker compose -f docker-compose.ubuntu.yml up -d --force-recreate backend
   ```

## Nota

La API pública de catálogo, tasa BCV y auth es **intencional** para la tienda. Lo sensible (pedidos, pagos, stock admin, costos) requiere JWT y rol adecuado.
