## Why
ECOMM-186: https://linear.app/joel-penaloza/issue/ECOMM-186

Estilos, suelas, capelladas y rangos de talla eran listas fijas para todos los talleres. Un taller no podía registrar, por ejemplo, una suela de poliuretano o un rango «Bebé 16–20».

## What Changes
- **Tabla `workshop_catalog_value`** por canal: estilos, suelas, capelladas y rangos de talla propios de cada taller. Un rango con el código de uno común guarda el desde/hasta que el taller le dio.
- **API admin:** `workshopCatalogValues`, `saveWorkshopCatalogValue`, `deleteWorkshopCatalogValue`.
- **Validación:** los campos `estilo`, `suela`, `capellada` y `rangoTallas` dejan las opciones fijas y aceptan los valores comunes más los del taller del canal activo. En el canal principal, el superadministrador acepta los de todos los talleres.
- **Reglas:** sin duplicados de nombre o código; tallas de 15 a 50; una talla pertenece a un solo rango; un valor usado en productos del taller no se elimina; quitar el ajuste de un rango común lo devuelve al original.
- **Dashboard:** «Administrar» junto a Estilo, Suela, Capellada y Rango de talla abre un diálogo para agregar, renombrar o quitar. Los ajustes de precio y la generación de variantes usan los rangos del taller.

## Why not facets
Las facetas de Vendure son globales y no guardan las tallas desde/hasta de un rango. Una tabla por canal mantiene los valores privados de cada taller y deja validar en el servidor.

## Impact
- Migración `1791780100000-workshop-catalog-values`.
- Las categorías de la tienda siguen usando los estilos comunes. Un estilo propio aparece en los filtros de la tienda, pero no en las categorías por estilo.
