## Why

- «Cupones» (ECOMM-157) e «IVA» no aparecen en el menú Multivendedor. Las páginas funcionan si se abren por su dirección.
- Un `navMenuItem` declarado en la ruta se descarta si la extensión se registra antes que la sección que lo contiene. Las extensiones se registran en orden alfabético: `coupons` y `footwear-catalog` van antes que `multivendor`.

## What Changes

- `addSectionMenuItems` en `shared/dashboard/section-menu.ts` agrega ítems a una sección con `navSections`, que se aplica cuando ya existen todas las secciones. Un ítem que ya está no se repite.
- Cupones, IVA e Imágenes usan ese ayudante. Imágenes ya tenía un arreglo propio, que se reemplaza.

## Impact

- `skip_specs: true`: restaura el menú que ya describe `marketplace-coupons` («Cupones del taller») sin cambiar requisitos.
- Código: `apps/server/src/plugins/{coupons,footwear-catalog,media,shared}/dashboard`. Sin cambios en la API ni en la base.
