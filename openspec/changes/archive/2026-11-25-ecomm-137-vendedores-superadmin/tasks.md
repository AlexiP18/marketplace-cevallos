## Implementation
- [x] 1.1 Solicitudes pendientes primero en el listado.
- [x] 1.2 Modal con motivo obligatorio para rechazar y suspender.
- [x] 1.3 Redes sociales en su bloque, sin desbordarse.
- [x] 1.4 Pruebas.

## Evidence
- **Servidor:** `test/seller-review-admin.test.cjs` (4 pruebas); `tsc --noEmit` sin errores; el dashboard no tiene errores de tipos nuevos.
- **Pendiente:** el orden con la base real y el modal se comprueban en la prueba local de la API.
