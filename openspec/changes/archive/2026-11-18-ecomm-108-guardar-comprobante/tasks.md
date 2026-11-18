## Implementation
- [x] 1.1 `type="submit"` en «Guardar comprobante» y «Confirmar despacho».
- [x] 1.2 Mensaje de resultado junto a las acciones.
- [x] 1.3 Prueba de formularios del dashboard, con la comprobación sobre la versión anterior.
- [x] 1.4 Checks y MR.

## Evidence
- **Producción, 18/11:** `warehouse_order_operation` tiene 0 filas, y la historia del pedido 5 muestra `ArrangingPayment` → `Cancelled` por «Reserva expirada automáticamente».
- **`useButton` de Base UI:** asigna `type: 'button'` a los botones nativos.
- **La prueba nueva sobre la versión anterior** señala `dispatch-page.tsx:72` y `:78`.
- **Checks:**
  - servidor: 255 pruebas; las dos que cargan `vendure-config` se repitieron con su `.env`;
  - tipos del servidor y del dashboard;
  - build;
  - `spec:validate`.
