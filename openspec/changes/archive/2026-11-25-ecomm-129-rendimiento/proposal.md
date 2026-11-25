## Why
ECOMM-129: https://linear.app/joel-penaloza/issue/ECOMM-129

Auditoría externa, hallazgos P1, P4, P5 y P6:

- **P1:** el kardex calculaba las ventanas sobre todo `stock_movement` y filtraba el almacén después.
- **P4:** faltaba un índice en `marketplace_reservation("aggregateOrderId")`.
- **P6:** el pool de Postgres no tenía `max` ni límites de tiempo.

## What Changes
- **Kardex:** filtra las ubicaciones del almacén dentro del CTE. Las ventanas van por variante y ubicación, así que los saldos no cambian.
- **Migración `1791778700000-performance-indexes`:**
  - `marketplace_reservation ("aggregateOrderId", "status")`;
  - `stock_movement ("stockLocationId", "createdAt" DESC, "id" DESC)`.
- **`dbConnectionOptions.extra`:**
  - `max` desde `DB_POOL_MAX`, 10 por defecto;
  - `statement_timeout` (`DB_STATEMENT_TIMEOUT_MS`) e `idle_in_transaction_session_timeout` (`DB_IDLE_TX_TIMEOUT_MS`) son opcionales y van solo en el servicio de la API (revisión de la MR): la configuración la comparten el Worker y las migraciones, que pueden tardar más;
  - el README de producción explica cómo ponerlos.
- **P5, matiz:** el vencimiento de reservas ya tiene su propio Worker de BullMQ (concurrencia 2) y no compite con PDF ni Excel. No se cambió la concurrencia.
- **P2** (informe de estadísticas en el worker) queda como tarea aparte.

Sin cambio de comportamiento (`skip_specs: true`).
