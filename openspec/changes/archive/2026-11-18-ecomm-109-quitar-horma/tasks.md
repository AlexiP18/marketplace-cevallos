## Implementation
- [x] 1.1 Quitar el campo personalizado y la clave de filtro; `horma` obsoleto en la API; la tienda deja de pedirlo.
- [x] 1.2 Migración generada desde la función original.
- [x] 1.3 Pruebas.
- [x] 1.4 Checks y MR.

## Evidence
- **Producción (lectura):** 1 de 5 productos con horma («casual»). La función y el trigger coinciden con los de local.
- **Migración contra el Postgres local**, en una transacción revertida:
  - `up()`: la función y el trigger sin horma, la columna eliminada y 0 filas del índice con horma (antes 20);
  - el índice se recalcula sin horma;
  - `down()` restaura la columna, la función y el trigger.
- **`test:catalog-search`**, con una base aislada y migraciones reales: `RemoveProductHorma1791778000000` se aplica y la integración termina correctamente. El filtro antiguo `horma` se ignora y sus valores salen vacíos.
- **Checks:**
  - servidor: 274 pruebas;
  - tienda: 130 pruebas y `check-types`;
  - tipos del servidor y del dashboard;
  - build.
