## Why
ECOMM-78: https://linear.app/joel-penaloza/issue/ECOMM-78

Los compradores no podían calificar ni comentar los productos ni los talleres. Quien compra no tenía opiniones de otros compradores para decidir, y el taller no recibía comentarios ni podía responderlos.

## What Changes
- **Servidor:** nuevo plugin `reviews` con la tabla `marketplace_review`.
  - Solo opinan clientes con sesión que compraron el producto o en el taller: un pedido del taller pagado, enviado o entregado.
  - Cada cliente tiene una reseña por producto y una por taller; puede editarla o eliminarla.
  - Las reseñas se publican de inmediato. El autor se muestra como «María S.».
  - Shop API: listas, resumen (promedio y distribución) y elegibilidad públicos; publicar, editar y eliminar con sesión.
  - Admin API (`UpdateSeller`): el almacén ve las suyas, responde en público y oculta con motivo. El superadministrador ve todas y las oculta o vuelve a publicar, pero no responde por el taller.
- **Dashboard:** Multivendedor › «Reseñas», con filtros por tipo y estado, paginación, respuesta y ocultar o volver a publicar.
- **Tienda:**
  - ficha de producto: calificación promedio junto al título y sección «Opiniones de compradores»;
  - página del taller: calificación promedio en la cabecera y sección «Opiniones sobre el taller»;
  - la sección muestra el resumen, la distribución, la lista con «Ver más opiniones» y la respuesta del taller;
  - el formulario usa estrellas, título (solo en productos) y comentario, con avisos para iniciar sesión o cuando el cliente no compró.

## Capabilities
### New Capabilities
- `marketplace-reviews`: reseñas y calificaciones de productos y talleres.
### Modified Capabilities
Ninguna.

## Impact
- **Servidor:**
  - `plugins/reviews` (reglas puras, entidad, servicio, API y página del dashboard);
  - migración `1791777200000-marketplace-review`;
  - `SellerProfileService.findByChannel`;
  - `vendure-config.ts`;
  - `superadmin-scope.ts` (ruta `/reviews`);
  - `tsconfig.dashboard.json`;
  - `src/gql/graphql-env.d.ts`, regenerado.
- **Storefront:**
  - `features/reviews` (datos, acciones, componentes y mensajes es/en/de);
  - ficha de producto y página del taller;
  - registro de la feature en `eslint.config.mjs` y `.upgrades/areas.json`.
- **Migración:** crea una tabla nueva, sin tocar datos existentes. Las claves foráneas usan `ON DELETE CASCADE` hacia `product`, `seller_profile` y `customer`.
