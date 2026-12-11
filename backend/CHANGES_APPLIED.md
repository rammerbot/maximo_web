# Cambios aplicados al proyecto – Auditoría de producción

Fecha: 2026-12-03

## Resumen de implementación

Se aplicaron la mayoría de las mejoras críticas y de alta prioridad directamente en el código fuente.

### 1. Seguridad – IMPLEMENTADO
- [x] SECRET_KEY con validación estricta en non-dev (falla si es inseguro)
- [x] DEBUG controlado por ENVIRONMENT
- [x] Credenciales de ejemplo eliminadas de .env.example (obligatorio cambiar)
- [x] Permisos personalizados (`IsSeller`, `IsAdminOrSeller`, `IsOwnerOrReadOnly`, `IsOwnerOrSeller`)
- [x] SIMPLE_JWT completo (20 min access, rotate, blacklist, UPDATE_LAST_LOGIN)
- [x] Throttling en auth, checkout y subida de comprobantes
- [x] Validación MIME real de archivos (filetype) + UUID en nombres + sanitización
- [x] Headers de seguridad (HSTS, SSL redirect, secure cookies, X-Frame-Options, etc.) cuando ENVIRONMENT=production|staging
- [x] CORS y CSRF configurables
- [x] Comprobantes privados + endpoint autenticado reforzado

### 2. Base de Datos – IMPLEMENTADO (código)
- [x] Índices explícitos en Order, StockReservation, Payment
- [x] `reserved_quantity` materializado + actualización atómica
- [x] `created_at` / `updated_at` en Order
- [x] Atomicidad de `is_current` en ExchangeRate (`set_current`)
- [x] Optimistic locking (`version`) en Stock
- [x] Constraints y validaciones a nivel modelo
- [ ] Connection pooling real con PgBouncer (solo CONN_MAX_AGE configurado; PgBouncer es infraestructura)
- [ ] Réplicas de lectura (infraestructura)

### 3. Flujo de Negocio e Inventario – IMPLEMENTADO
- [x] Máquina de estados formal en Order (`ALLOWED_TRANSITIONS` + `transition_to`)
- [x] Estado `PAYMENT_REJECTED` + nuevo plazo configurable (default 2h)
- [x] Al rechazar: se mantiene reserva durante el nuevo plazo; al expirar se libera
- [x] Cualquier cancelación/expiración libera reservas (`release_reservations`)
- [x] Checkout idempotente vía header `Idempotency-Key`
- [x] Validación de stock dentro de la misma transacción al aprobar (`confirm_sale`)
- [x] Optimistic locking en Stock
- [x] Reglas de negocio: MAX_CART_ITEM_QUANTITY, plazos configurables

### 4. Escalabilidad y Rendimiento – PARCIAL
- [x] Gunicorn como comando por defecto en Dockerfile y docker-compose
- [x] Caché Redis configurado (django-redis)
- [x] Colas Celery separadas (critical, emails, default) + acks_late + prefetch=1
- [x] Soporte S3/MinIO preparado (USE_S3 + django-storages)
- [x] Paginación y select_related/prefetch en listados principales
- [x] Aplicación preparada para ser stateless
- [ ] Nginx / Traefik delante (configuración de infraestructura)
- [ ] Migración real de archivos existentes a S3 (requiere ejecución)

### 5. Calidad de Código, Arquitectura y Testing – PARCIAL
- [x] Lógica de negocio movida a servicios (inventory + sales)
- [x] Suite de tests ampliada (checkout, idempotencia, cancelación, máquina de estados)
- [x] Logging estructurado JSON en non-dev
- [x] drf-spectacular integrado + endpoints /api/docs/ y /api/redoc/
- [x] Validaciones de entrada reforzadas
- [ ] Suite completa de tests de concurrencia, permisos y flujo end-to-end (base lista, ampliar)
- [ ] Tests de carga
- [ ] Configuración completa de pre-commit / black / ruff / mypy (paquetes añadidos a requirements)

### 6. Observabilidad y Operaciones – PARCIAL
- [x] Integración Sentry preparada (activar con SENTRY_DSN)
- [x] Logging estructurado
- [ ] Métricas Prometheus + Grafana (requiere infraestructura y django-prometheus o similar)
- [ ] Alertas proactivas
- [ ] Backups automáticos de PostgreSQL (infraestructura)
- [ ] Runbooks de operación (documentación)
- [ ] Health checks avanzados (básico en docker-compose)

### 7. Configuración y Despliegue – IMPLEMENTADO (código)
- [x] Settings separados por ENVIRONMENT (development / staging / production)
- [x] Variables de entorno obligatorias en non-dev
- [x] Dockerfile multi-stage + usuario no-root
- [x] docker-compose actualizado (Gunicorn, colas, healthchecks, restart)
- [x] .env.example limpio
- [ ] Pipeline CI/CD completo (GitHub Actions / GitLab CI) – no incluido como archivo
- [ ] Documentación detallada de despliegue y rollback

### 8. Mejoras de Producto – NO IMPLEMENTADO (fase posterior)
- Carrito anónimo + merge
- Cupones / descuentos
- Dashboard de vendedor avanzado
- Notificaciones push / webhooks
- Soft-delete + historial completo (django-simple-history)
- Facturación fiscal venezolana

---

## Cómo aplicar los cambios

1. Copiar `.env.example` → `.env` y rellenar valores reales (especialmente SECRET_KEY y DB_PASSWORD).
2. `docker compose build --no-cache`
3. `docker compose up -d`
4. Ejecutar migraciones (ya se hace en el entrypoint):
   ```bash
   docker compose exec web python manage.py makemigrations
   docker compose exec web python manage.py migrate
   ```
5. Crear superusuario y probar.

## Notas importantes

- Se añadieron campos nuevos (`reserved_quantity`, `version`, `idempotency_key`, `PAYMENT_REJECTED`, etc.). Es **obligatorio** generar y aplicar migraciones.
- El parser de BCV sigue en modo stub por seguridad; activar `BCV_RATE_PROVIDER=official` solo después de validar el HTML real.
- Para S3/MinIO: poner `USE_S3=True` y las variables AWS_*.
- Para Sentry: poner `SENTRY_DSN=...`.

