## Implementation
- [x] 1.1 «Ayuda y soporte» solo para el superadministrador (menú, ruta y API).
- [x] 1.2 Horario de atención por días, con sábado, domingo y feriados.
- [x] 1.3 Tabla de tallas por bloques con edición por bloque.
- [x] 1.4 Pruebas.

## Evidence
- **Servidor:** `test/warehouse-dashboard-ecomm139.test.cjs` (5 pruebas); pruebas de soporte, alcance y página del taller en verde; `tsc` del servidor y del dashboard sin errores nuevos.
- **Tienda:** `tests/seller/workshop-schedule.test.mjs`; 187 pruebas en verde.
- **Pendiente:** revisar el editor de horario y la tabla en el navegador.
