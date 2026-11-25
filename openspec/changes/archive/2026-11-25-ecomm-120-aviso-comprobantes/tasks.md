## Implementation
- [x] 1.1 Consulta del número de comprobantes pendientes del almacén activo, con permiso de despacho.
- [x] 1.2 Alerta en la campana del dashboard con enlace a Pagos y despacho.
- [x] 1.3 Pagos y despacho con tarjetas, estados en español y pendientes primero; enlace directo desde el correo.
- [x] 1.4 Pruebas, compilación y comprobación con la API local.

## Evidence
- **API local** (pedido 6APX32XYMFY61QCD de Wonderland con comprobante pendiente):
  - `warehousePendingProofCount` devuelve 1 en el canal de Wonderland y 0 en el canal principal;
  - sin sesión responde `FORBIDDEN`;
  - `warehouseDispatchOrders` devuelve el pedido 48 en `ArrangingPayment` con el comprobante `PENDING`, primero en la lista.
- **Pruebas:** `test/pending-proofs-alert.test.cjs` (3, nueva), `warehouse-permissions`, `dashboard-forms`, `transactional-emails` (enlace actualizado) y `pdf-documents`, en verde.
- **Compilación:** `npm run build -w server` (tipos, arquitectura, servidor y dashboard) correcta.
- **Pendiente:** ver la alerta en la campana con la cuenta del taller. El superadministrador no ve Bodega (ECOMM-114), así que la comprobación visual queda para el propietario.
