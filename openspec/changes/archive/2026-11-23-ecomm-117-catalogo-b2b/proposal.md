## Why
ECOMM-117: https://linear.app/joel-penaloza/issue/ECOMM-117

El propietario pidió mejoras en el catálogo de compra al detal y en Mayorista B2B.

- **Al detal (`/search`):**
  - la barra lateral de filtros no se desplazaba;
  - la suela era una selección única;
  - faltaba un filtro por taller;
  - el encabezado solo decía «Buscar»;
  - las tarjetas no mostraban el taller;
  - las tallas de la ficha iban de mayor a menor.
- **Mayorista B2B:**
  - cualquiera lo veía; debe verse solo con un RUC registrado;
  - el buscador estaba en la barra del catálogo, no en el encabezado;
  - las tallas de los filtros no estaban ordenadas;
  - no había filtro de color.

## What Changes
- **API (servidor):**
  - `FootwearAttributeFilterInput.suelas` acepta hasta 10 suelas. Se combina con las tallas como «atributos Y (alguna talla) Y (alguna suela)» sobre la misma variante; cada `@>` usa el índice GIN;
  - consulta `productWorkshops(productIds)`: el taller de cada producto publicado, tenga o no WhatsApp.
- **Al detal:**
  - el panel de filtros se desplaza por su cuenta en escritorio;
  - suelas en píldoras de elección múltiple (`suela` repetido en la URL);
  - filtro «Taller» (`taller`), salvo en la página de un taller;
  - encabezado destacado del catálogo (`PageHero`) con modelos, talleres y accesos a las categorías;
  - cada tarjeta muestra arriba su taller, con enlace a su página;
  - las tallas de la ficha van de menor a mayor.
- **Mayorista B2B:**
  - solo con un RUC válido en la cuenta, comprobado en el servidor;
  - sin él, el selector de modo no aparece, y `?modo=b2b` muestra el inicio al detal con un aviso para iniciar sesión o registrar el RUC;
  - el buscador es el del encabezado, con distintivo «B2B» y color terracota, y busca dentro del catálogo mayorista;
  - las tallas van de menor a mayor, y hay filtro de color con la misma lista que al detal.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-catalog`: requisito nuevo, «Búsqueda con varias suelas».
- `storefront-shopping`:
  - modificados: «Vistas diferenciadas B2C y B2B» y «Tallas de selección múltiple»;
  - añadido: «Catálogo al detal con encabezado, taller y filtros».

## Impact
- **Servidor:**
  - `footwear-catalog/services/catalog-attribute.ts` y su esquema;
  - `multivendor` (`SellerProfileService.productWorkshops` y su resolver).
- **Tienda:**
  - `features/search` (filtros, entrada de búsqueda y encabezado);
  - `features/products` (tarjeta, grilla, carruseles y orden de tallas);
  - `features/catalog` (B2B: acceso, filtros y buscador);
  - `site/home/page.tsx`.
- **Contrato:** solo se añaden campos (`suelas` y `productWorkshops`). `suela` sigue funcionando para los enlaces antiguos.
- **Datos:** ninguno.
