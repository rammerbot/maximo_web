# API principal

- `POST /api/v1/auth/register/` registro
- `POST /api/v1/auth/token/` login JWT
- `POST /api/v1/auth/token/refresh/` renovar JWT
- `GET/PATCH /api/v1/auth/me/` perfil (nombre/username/cédula protegidos; email aún requiere flujo de verificación antes de habilitarse en producción)
- `POST /api/v1/auth/change-password/`
- `GET/POST/PATCH/DELETE /api/v1/cart/` carrito (POST: product_id, quantity; PATCH: item_id, quantity)
- `GET /api/v1/products/`, `GET /api/v1/categories/`
- `GET /api/v1/motorcycle-brands/`, `GET /api/v1/motorcycle-models/`
- `POST /api/v1/orders/checkout/` (currency USD|VES, delivery_method PICKUP|SHIPPING, address_id si SHIPPING)
- `GET /api/v1/orders/` historial del cliente
- `POST /api/v1/payments/proofs/` multipart: order_id, bank, reference, amount, currency, file
- `GET /api/v1/payments/proofs/{id}/file/` archivo privado autenticado
- `GET /api/v1/seller/payments/`; `POST .../{id}/approve/` o `reject/`
- `GET /api/v1/seller/orders/`; `POST .../{id}/status/`
- `GET /api/v1/shipments/`; `POST .../{id}/update_status/`
- `GET /api/v1/exchange-rate/current/`

La creación de usuarios vendedores y administradores se hace desde Django Admin por un superusuario.
