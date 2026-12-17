## Why
Con la Fase 1 (ECOMM-200) cada par tiene QR, estado y ubicación, pero la bodega todavía no puede registrar lo que pasa después:
- un par dañado o impar sigue a la venta;
- una devolución del comprador no vuelve al stock;
- un par que no aparece solo se corrige con un ajuste por cantidad, que no admite pares con QR;
- nadie comprueba que lo registrado en una percha esté ahí.

El diagnóstico del 2026-12-08 agrupó esto como Fase 2, «control». El usuario la pidió el 2026-12-09.

## What Changes
- **Aislar un par:** cuarentena, dañado o impar. El par pasa a una ubicación de cuarentena que no se vende, con dos asientos de suma cero. Un par alistado se retira antes de su pedido. El Administrador lo devuelve a una percha escaneándolo.
- **Dar de baja (solo el Administrador):**
  - «perdido», para un par en percha que no aparece;
  - «anulado», para un par aislado o en recepción.

  Ambos descuentan 1 par. Un perdido que aparece vuelve a sumar al escanearlo en una percha.
- **Devolución:**
  - un par despachado vuelve a una percha o a cuarentena (+1) y su QR puede alistarse otra vez;
  - en un cambio de talla sale otro par en percha (−1) para la misma línea del pedido;
  - el pedido y su pago no cambian.
- **Conteo cíclico por percha:**
  - se escanean los pares de la percha y se ven los que faltan, los que estaban en otra ubicación y los pares sin QR;
  - el Administrador aplica las diferencias: los faltantes pasan a perdidos, los de otra ubicación se trasladan y los perdidos que aparecen vuelven a sumar.
- **Pantalla nueva** «Bodega → Control de pares»: consulta de un QR con su historial y sus acciones, lista de pares aislados y conteo cíclico.
- **Traslados por escaneo:** ya entregados en la Fase 1 («Ubicar pares escaneando»).

**Decisiones tomadas por defecto**, a confirmar por el usuario:
- la devolución no reembolsa en el sistema;
- dar de baja, devolver a percha un aislado o perdido y aplicar un conteo corresponden al Administrador;
- un perdido puede volver si aparece.

## Capabilities
### Modified Capabilities
- `warehouse-operations`: aislamiento y baja de pares, devoluciones con cambio de talla y conteo cíclico.

## Impact
- Migración `1791780600000-warehouse-pair-control`:
  - columna `kind` en `warehouse_reception_area`, con la zona de cuarentena;
  - CHECK de estados en `warehouse_pair`;
  - tablas `warehouse_count` y `warehouse_count_scan`.
- `plugins/warehouse`:
  - `pair-states.ts`, entidades, `services/warehouse-control.service.ts` y `api/warehouse-control.resolver.ts`;
  - `warehouse.service.ts`: ubicación de cuarentena, helpers internos y recuperación por escaneo;
  - `warehouse-pair.service.ts`: conteo por estados dentro del almacén, historial y aislados.
- Dashboard: `control-page.tsx`, `cycle-count-card.tsx`, `control-queries.ts` y la ruta `/warehouse/control`.
- GraphQL de administración:
  - consultas `warehousePair`, `warehouseIsolatedPairs`, `warehouseCounts` y `warehouseCount`;
  - mutaciones `isolateWarehousePair`, `writeOffWarehousePair`, `returnWarehousePair`, `startWarehouseCount`, `scanWarehouseCount`, `cancelWarehouseCount` y `applyWarehouseCount`.
- Depende de ECOMM-200 (MR !107).
