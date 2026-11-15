## Why
ECOMM-66: https://linear.app/joel-penaloza/issue/ECOMM-66

La tienda solo muestra los talleres en una sección del inicio: hasta 12, con su contacto y sin enlace a sus productos. El comprador no puede conocer un taller ni ver su oferta por separado, y la ficha de producto no indica de qué taller es. Además, la consulta pública `sellerProfileBySlug` devuelve perfiles de cualquier estado, incluidos pendientes, rechazados o suspendidos, con su dirección y teléfono.

## What Changes
- **Tienda:** `/workshops` lista todos los talleres activos. `/workshops/[slug]` muestra el perfil público del taller y sus productos, con los filtros, el orden y la paginación de la búsqueda, y enlaza al catálogo mayorista filtrado por ese taller.
- **Ficha de producto:** muestra el taller y enlaza a su página.
- **Inicio y menú:** enlazan a estas páginas.
- **Shop API:**
  - `sellerProfileBySlug` responde solo con talleres activos;
  - se agrega `Product.workshop`, con el perfil público del taller dueño si está activo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `vendor-channels`: el directorio público limita a talleres activos también la consulta por slug y el taller del producto.
- `storefront-shopping`: páginas de talleres y taller en la ficha de producto.

## Impact
- `multivendor`: resolvers y servicio de perfiles.
- Storefront: feature `seller`, ruta `/workshops`, ficha de producto, inicio y navegación, más mensajes en es/en/de.
- Sin migraciones.
- La búsqueda reutiliza el filtro `workshop` existente, que usa el código del canal; el registro de vendedores crea ese código igual al slug.
