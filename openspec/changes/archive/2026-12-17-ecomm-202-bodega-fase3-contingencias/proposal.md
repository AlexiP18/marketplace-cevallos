## Why
La Fase 3 del diagnóstico de inventario del 2026-12-08 («contingencias») cubre lo que pasa cuando algo falla en la bodega:
- una etiqueta se moja o se rompe y su QR ya no sirve, y la Fase 1 no permite reemplazarlo;
- el ajuste por cantidad acepta cualquier texto como motivo, y las notas del kardex se pueden modificar después;
- el lector USB solo funciona en alistamiento y en las pantallas de pares; en recepción, traslados y kardex solo hay cámara.

Además, un lector USB configurado en inglés escribe `SBX1Ñ…` con apóstrofos cuando el teclado de la computadora está en distribución latinoamericana o española. El usuario pidió la Fase 3 el 2026-12-09.

## What Changes
- **Reemplazo de QR dañado:**
  - si el QR se lee, se escanea en «Control de pares» y se emite uno nuevo;
  - si no se lee, se identifica por descarte en la percha: se leen los QR legibles de la variante y los pares que quedan sin leer reciben QR nuevos, siempre que coincidan con las cajas ilegibles;
  - el QR anterior queda anulado con el enlace al nuevo y, si se escanea, el sistema avisa que fue reemplazado;
  - la reimpresión de un ingreso usa el QR vigente de cada par;
  - el reemplazo no mueve stock.
- **Ajuste con código de motivo:** diferencia de conteo, deterioro, error de registro, muestra u otro, además de la nota. El kardex lo muestra.
- **Notas del kardex protegidas:** después de su primer llenado no se pueden modificar ni borrar.
- **Lector USB en todas las pantallas:** cada lector con cámara tiene también un campo para el lector USB o el teclado. Las pantallas que ya tenían su campo lo conservan.
- **Lecturas corregidas:** el servidor corrige `SBX1Ñ…` y `SBS1Ñ…` con apóstrofos en todas las lecturas.

**Decisiones tomadas por defecto**, a confirmar por el usuario:
- el supervisor es el rol Administrador (decisión de la Fase 1); el ajuste ya era solo del Administrador;
- la impresión ZPL queda fuera porque se imprime en hojas PDF (decisión de la Fase 1);
- reemplazar un QR lo puede hacer el bodeguero o el administrador.

## Capabilities
### Modified Capabilities
- `warehouse-operations`: ajuste con código de motivo, notas del kardex protegidas y lector USB.
- `label-traceability`: reemplazo de un QR dañado y lecturas con teclado latinoamericano.

## Impact
- Migración `1791780700000-warehouse-label-replacement`:
  - columnas `voidedAt` y `replacedById` en `label_code`;
  - columna `reasonCode` en `warehouse_movement_note`;
  - trigger que protege las notas del kardex.
- `plugins/labeling/services/label-code.service.ts`: anulación, reemplazo y QR vigente al reimprimir.
- `plugins/warehouse`:
  - `services/warehouse-relabel.service.ts` (nuevo);
  - `warehouse-pair.service.ts`: cambio de QR del par e historial por par;
  - `warehouse.service.ts`: ajuste con código y lecturas corregidas;
  - `adjustment-reasons.ts` (nuevo).
- `plugins/shared/scanned-code.ts`: corrige las lecturas, compartido con el dashboard.
- Dashboard: campo USB en `code-scanner.tsx`, motivo del ajuste en Recepción, kardex, reemplazo en «Control de pares» y `relabel-card.tsx`.
- GraphQL de administración:
  - `warehouseShelfPairs`, `replaceWarehousePairLabel` y `replaceUnreadableWarehouseLabels`;
  - `reasonCode` en `WarehouseStockInput` y `WarehouseKardexEntry`.
- Depende de ECOMM-201 (MR !108).
