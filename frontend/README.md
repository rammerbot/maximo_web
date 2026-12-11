# Frontend — Inversiones Maximiliano 2024

Frontend de la tienda virtual de repuestos para motos, diseñado con el estilo visual de [maximiliano2024.com](https://maximiliano2024.com/).

## Stack

- **Next.js 15** (App Router)
- **TypeScript**
- **Tailwind CSS** (tema oscuro + verde neón)
- **Zustand** (estado global: auth + carrito)
- **Axios** (cliente API con refresh JWT automático)
- **Lucide React** (iconos)

## Diseño

Inspirado directamente en maximiliano2024.com:

- Fondo negro profundo (`#050505`)
- Acento verde neón (`#00e676`)
- Tipografía bold / black
- Grid sutil de fondo
- Cards con borde verde en hover
- Estética industrial / racing

## Páginas incluidas

| Ruta | Descripción |
|------|-------------|
| `/` | Home con hero, categorías y CTA |
| `/productos` | Catálogo con búsqueda y filtros |
| `/productos/[id]` | Detalle de producto + agregar al carrito |
| `/carrito` | Carrito persistente |
| `/checkout` | Checkout (moneda USD/VES + método de entrega) |
| `/cuenta` | Historial de pedidos + subida de comprobante |
| `/auth/login` | Login JWT |
| `/auth/register` | Registro de clientes |
| `/nosotros` | Página institucional |

## Configuración

1. Copia el ejemplo de variables:
   ```bash
   cp .env.local.example .env.local
   ```

2. Ajusta la URL del backend:
   ```
   NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
   ```

3. Instala y ejecuta:
   ```bash
   npm install
   npm run dev
   ```

   Abre [http://localhost:3000](http://localhost:3000)

## Integración con el backend

El frontend consume la API REST del backend Django:

- JWT (login + refresh automático)
- Catálogo de productos y categorías
- Carrito
- Checkout con Idempotency-Key
- Subida de comprobantes de pago
- Historial de pedidos del cliente
- Tasa BCV actual

## Notas

- El carrito y el checkout requieren autenticación.
- Al confirmar un pedido se reserva stock por 6 horas.
- El cliente debe subir el comprobante desde `/cuenta`.
- El diseño es 100% responsive.

## Próximas mejoras sugeridas

- Dashboard de vendedor
- Gestión de direcciones
- Notificaciones en tiempo real
- Filtro por compatibilidad de moto
- Modo oscuro/claro (actualmente solo dark)
