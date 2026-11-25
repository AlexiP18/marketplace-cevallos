## Implementation
- [x] 1.1 Columna `extensions` y `ReservationService.extend`, con validaciones y reprogramación del vencimiento.
- [x] 1.2 Mutación con permiso de despacho y comprobación del almacén del pedido.
- [x] 1.3 Correo `reservation-extended` al comprador.
- [x] 1.4 Formulario en Pagos y despacho.
- [x] 1.5 Pruebas, compilación y prueba de punta a punta en local.

## Evidence
- **Punta a punta en local:**
  - el cliente de prueba `cliente.prueba127@calzarte.test` reservó un par de «Samba» por la Shop API (pedido 2RTAGMWJCB38KLPL; el pedido del taller JEF3ZFWS5PLH1UPH vencía a las 11:03 UTC);
  - `extendWarehouseReservation` con el acuerdo «no» respondió «Indica el acuerdo con el comprador»;
  - con 24 horas y un acuerdo válido devolvió `2026-11-26T10:18:17.072Z`; `marketplace_reservation` quedó en `PENDING` con ese vencimiento y el registro (`from`, `to`, `hours`, `reason`, `by`, `at`);
  - desde el canal de Wonderland, la misma mutación respondió `FORBIDDEN`;
  - la Shop API (`activeOrder.marketplaceReservations`) devolvió el nuevo vencimiento y Redis tiene el trabajo `reservation-52` reprogramado;
  - Mailpit recibió «Tienes más tiempo para pagar tu pedido 2RTAGMWJCB38KLPL», con el taller, el acuerdo, «26 de noviembre de 2026 a las 05:18» y el enlace al checkout.
- **Pruebas:** `test/reservation-extension.test.cjs` (3), `transactional-emails` (17 plantillas, más la nueva prueba), `pending-proofs-alert` y `dashboard-forms`, en verde.
- **Compilación:** `npm run build -w server` correcta.
