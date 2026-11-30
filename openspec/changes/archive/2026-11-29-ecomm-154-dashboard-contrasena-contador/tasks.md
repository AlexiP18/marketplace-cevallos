## Implementation
- [x] 1.1 Campo de contraseña con su icono de ver u ocultar.
- [x] 1.2 Contador rediseñado con +10 min, +30 min y +1 h.
- [x] 1.3 Contador y «Extender el plazo de pago» arriba en Pagos y despacho.
- [x] 1.4 `addWarehouseReservationTime` y `startedAt`.
- [x] 1.5 Pruebas.

## Evidence
- **Pruebas:** `test/dashboard-ecomm154.test.cjs` (6 pruebas) y `test/reservation-extension.test.cjs`, que sigue pasando.
- **Suite del servidor:** 431/431.
- **Compilación:** `npm run build` sin errores; `check-types:dashboard` sin errores propios.
- **Prueba en vivo (puerto 3100, base local):**
  - `startedAt` de una reserva de 45 minutos queda 45 minutos antes de su vencimiento;
  - el superadministrador no puede sumar tiempo (sin permiso de despacho del canal).
- **Pendiente (manual):** revisar en el navegador el contador, sus botones y los campos de contraseña.
