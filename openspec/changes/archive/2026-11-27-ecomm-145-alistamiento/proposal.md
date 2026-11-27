## Why
ECOMM-145: https://linear.app/joel-penaloza/issue/ECOMM-145

En Alistamiento:
- la cámara no mostraba dónde detectaba el QR;
- tras validar un par seguía abierta, sin un aviso claro;
- «Línea de pedido» era un desplegable largo, sin búsqueda.

## What Changes
- **`code-scan.ts`:**
  - `createLocatingDecoder` devuelve el texto y los puntos del código;
  - `detectionBox` los lleva al video mostrado con `object-contain`.
- **`CodeScanner`:**
  - dibuja un recuadro que sigue al código: amarillo mientras lee, verde si se validó y rojo si no correspondía;
  - `onCode` puede devolver si la lectura se validó;
  - con `closeOnSuccess`, al validarse cierra la cámara.
  - Los demás lectores de Bodega se comportan como antes.
- **Alistamiento:**
  - la cámara se cierra al validar el par y muestra el aviso;
  - `LineSearch` busca la línea por código del pedido, producto, código del producto, variante o SKU, sin tildes (`pick-line-search.ts`);
  - `warehousePickOrders` agrega `productName`, `productCode` y `variantName`.
