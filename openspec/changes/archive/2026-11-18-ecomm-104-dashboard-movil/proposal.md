## Why
ECOMM-104: https://linear.app/joel-penaloza/issue/ECOMM-104

El 18/11 se revisaron 20 pantallas del dashboard del taller con el tamaño de un iPhone 14 (390×844). Ninguna se desborda y el menú funciona, pero hubo problemas:
- **Listas:** Productos ocultaba el nombre, y Pedidos el cliente, el estado y el total.
- **Campos:** casi todos tenían letra de menos de 16 px, así que Safari amplía la pantalla al escribir.
- **Kardex:** el movimiento y los pares quedaban fuera de la pantalla.
- **Etiquetas:** la cuadrícula de diseño no se puede usar con el dedo.
- **Selectores nativos:** la flecha bajaba a otra línea, por `appearance: base-select` de Chrome 135 o posterior (también en Android).
- **Botones y casillas:** eran pequeños.

## What Changes
- **Orden inicial de columnas** (`viewOptionDefaults`):
  - Productos: foto, nombre y código.
  - Pedidos: código, cliente, estado, total y fecha del pedido; se oculta «Actualizado en».
  - Las preferencias guardadas de cada usuario se respetan.
- **`responsive.css`:**
  - selectores nativos en flex en cualquier tamaño;
  - a menos de 768 px: campos de 16 px, casillas de 20 px y botón del menú de 44 px.
- **Kardex:** una tarjeta por movimiento en el celular; la tabla se mantiene desde 768 px.
- **Etiquetas:** aviso en el celular de que el diseño se hace en computadora o tableta; imprimir con plantillas guardadas sí funciona.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `admin-platform`: uso del dashboard en el celular.

## Impact
- **Dashboard:**
  - `multivendor/dashboard/{index.tsx,responsive.css}`;
  - `footwear-catalog/dashboard/index.tsx`;
  - `warehouse/dashboard/{index.tsx,warehouse-page.tsx}`;
  - `labeling/dashboard/labeling-page.tsx`.
- **Prueba:** `test/dashboard-mobile.test.cjs`.
- **Sin cambios** en la API ni en los datos.
