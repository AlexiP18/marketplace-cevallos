## Why
ECOMM-73: https://linear.app/joel-penaloza/issue/ECOMM-73

Cada taller trabaja con su propia horma: el mismo número (por ejemplo, 38) puede medir distinto en dos talleres. La tienda no publicaba esas medidas (el catálogo mostraba «mm no publicados»), y el comprador elegía el número sin una referencia del fabricante.

## What Changes
- **Dashboard, Multivendedor › «Tabla de tallas»:** el almacén registra, para cada número, el largo del pie que calza con su horma.
  - Se escribe en cm o mm y se ven ambas unidades.
  - Se pueden agregar de una vez los números de sus productos.
  - El servidor valida: números válidos sin repetir, largo entre 8 y 35 cm, y el largo debe crecer con el número.
- **Tienda, ficha de producto:** junto a la elección del número:
  - se recuerda medir el pie, porque cada taller usa su propia horma;
  - cada número muestra su largo en cm;
  - se puede ver la tabla del taller;
  - «Medir mi pie» recomienda el número según esa tabla y permite elegirlo.

  Sin tabla, se muestra el recordatorio y se sugiere consultar al taller.
- **Catálogo mayorista:** la talla muestra «EU 38 · 24,3 cm (243 mm)», y la elección de talla o curva recuerda medir el pie.
- **API:** Admin `currentWorkshopSizeChart` y `updateCurrentWorkshopSizeChart` (`UpdateSeller`, canal activo); Shop `productSizeCharts(productIds)`, en lote.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: tabla de tallas de cada taller.
- `storefront-shopping`: medidas del taller y recordatorio de medir el pie al elegir el número.

## Impact
- `multivendor`:
  - entidad `WorkshopSizeChart` y migración `1791777100000-workshop-size-chart`;
  - `WorkshopSizeChartService`;
  - módulo puro `size-chart.ts`, incluido en `tsconfig.dashboard.json`;
  - resolvers y esquema;
  - página del dashboard `/my-size-chart`.
- Storefront:
  - `features/products/size-guide.ts` y `size-guide-panel.tsx`;
  - `product-info`, la ficha y el catálogo (`data.ts` y la tarjeta);
  - `features/seller/workshops/data.ts`;
  - mensajes es/en/de.
