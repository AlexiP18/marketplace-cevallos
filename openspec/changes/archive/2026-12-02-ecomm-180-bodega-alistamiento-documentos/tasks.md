## Implementation
- [x] 1.1 Talla, color, capellada y suela en Alistamiento.
- [x] 1.2 Tres documentos obligatorios para despachar (servidor y formulario).
- [x] 1.3 Pruebas.

## Evidencia
- Servidor: 491 pruebas sin fallos (incluye `test/warehouse-ecomm180.test.cjs` y `test/warehouse-dispatch-ecomm141.test.cjs`).
- `reservation-recovery.integration.ts` con Docker, PostgreSQL y Redis aislados: rechaza el despacho sin los documentos y despacha con los tres.
- Pendiente: Alistamiento y Pagos y despacho no se revisaron en el navegador (necesitan una cuenta de almacén).
