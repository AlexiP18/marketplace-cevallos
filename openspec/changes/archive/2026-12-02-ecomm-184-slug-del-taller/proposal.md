## Why
ECOMM-184: https://linear.app/joel-penaloza/issue/ECOMM-184

Si el taller cambiaba su nombre, el slug seguía siendo el del nombre anterior. Además, en «Mi almacén» el botón «Guardar cambios» quedaba al final de un formulario largo.

## What Changes
- **Mi almacén › Datos del negocio:** «Regenerar» crea el slug desde el nombre actual. El texto de ayuda dice cuál será el enlace nuevo.
- **Servidor:** el slug nuevo se valida (formato, otros talleres, slugs anteriores de otros talleres y canales). El slug anterior se guarda en `previousSlugs` y el rol del almacén se renombra (`seller-admin-<slug>`). El código y el token del canal no cambian.
- **Tienda:** `/workshops/<slug anterior>` redirige de forma permanente al slug actual, con los mismos filtros. Así siguen sirviendo los QR ya impresos.
- **Guardar cambios** va en la cabecera de «Mi almacén».

## Impact
- Migración `1791780000000-seller-previous-slugs` (columna `previousSlugs jsonb`).
- API admin: `UpdateSellerProfileBusinessInput.slug`.
