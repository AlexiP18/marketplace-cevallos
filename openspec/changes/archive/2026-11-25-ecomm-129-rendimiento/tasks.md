## Implementation
- [x] 1.1 Kardex filtrado dentro del CTE.
- [x] 1.2 Índices nuevos.
- [x] 1.3 Pool de Postgres explícito.
- [x] 1.4 Pruebas y comparación del kardex antes y después.

## Evidence
- **Kardex por la API local** (superadministrador, `warehouseKardex(take: 100)`): los resultados de los canales 2, 3 y 4 (38, 34 y 69 movimientos) son idénticos antes y después, con saldos y ubicaciones iguales.
- **Base local:** la migración `PerformanceIndexes1791778700000` corrió y existen `marketplace_reservation_aggregate_idx` y `stock_movement_location_created_idx`.
- **Pruebas:** `test/performance-audit.test.cjs` (2) y `migrations`, en verde. Tipos del servidor sin errores.
