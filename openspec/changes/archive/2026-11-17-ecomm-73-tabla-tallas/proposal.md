## Why
ECOMM-73: https://linear.app/joel-penaloza/issue/ECOMM-73

Cada taller trabaja con su propia horma: el mismo número (por ejemplo, 38) puede medir distinto en dos talleres. La tienda no publicaba esas medidas (el catálogo mostraba «mm no publicados»), y el comprador elegía el número sin una referencia del fabricante.

## What Changes
- **Tabla de referencia por defecto:** medidas promedio del 20 al 45, basadas en la guía de equivalencias que entregó el proyecto (por ejemplo, 38 = 24 cm). Cada almacén parte de ella, puede editarla y guardarla como tabla propia, o volver a la referencia. En la tienda, los talleres sin tabla propia muestran la referencia, rotulada como «medidas promedio».
- **Dashboard, Multivendedor › «Tabla de tallas»:** el almacén registra, para cada número, el largo del pie que calza con su horma.
  - Se escribe en cm o mm y se ven ambas unidades.
  - Se pueden agregar de una vez los números de sus productos.
  - El servidor valida: al menos un número, números válidos sin repetir, largo entre 8 y 35 cm, y el largo debe crecer con el número.
- **Tienda, ficha de producto:** junto a la elección del número:
  - se recuerda medir el pie, porque cada taller usa su propia horma;
  - cada número muestra su largo en cm;
  - se puede ver la tabla del taller;
  - «Medir mi pie» recomienda el número según esa tabla y permite elegirlo.

  Sin tabla, se muestra el recordatorio y se sugiere consultar al taller.
- **Modal «Medir mi pie» (ficha y catálogo):** tres pasos para medir el pie, deslizador limitado a la tabla (del N.º 20, 12,3 cm, al N.º 45, 28,5 cm, con la de referencia) y tablas de niños (20–33) y adultos (34–45) con el número recomendado resaltado. En la ficha avisa si el producto no tiene ese número.
- **Catálogo mayorista, «Medir mi pie»:** usa la tabla de referencia (Shop `referenceSizeChart`) y cubre del 20 al 45, incluidos los números de niños. Antes estaba limitado a EU 35–44.
- **Catálogo mayorista:** la talla muestra «EU 38 · 24,3 cm (243 mm)», y la elección de talla o curva recuerda medir el pie.
- **API:**
  - Admin: `currentWorkshopSizeChart`, `updateCurrentWorkshopSizeChart` y `resetCurrentWorkshopSizeChart` (`UpdateSeller`, canal activo).
  - Shop: `productSizeCharts(productIds)`, en lote, con `isReference`.
- **Corrección relacionada (ECOMM-60):** «Desconectar PayPal» llamaba a `api.mutate(documento)` sin variables. En el SDK eso devuelve una función y no envía nada, así que mostraba «PayPal desconectado» sin desconectarlo. Una prueba evita que vuelva a ocurrir en los dashboards.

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
