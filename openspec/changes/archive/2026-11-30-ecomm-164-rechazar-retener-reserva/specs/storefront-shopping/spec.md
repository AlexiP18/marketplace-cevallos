## ADDED Requirements

### Requirement: Volver a enviar el comprobante tras un rechazo
Si un taller rechaza el comprobante y retiene la reserva, el paso «Pago» y «Mis pedidos» SHALL abrir un modal con el motivo del taller, una vez por rechazo, y SHALL llevar al bloque de ese taller para volver a ingresar los datos de pago. El bloque SHALL mostrar el motivo. Mientras un comprobante está en revisión, el pago SHALL actualizarse sin recargar.

#### Scenario: El taller rechaza mientras el comprador espera
- **GIVEN** un comprador en el paso «Pago» con el comprobante de Wonderland en revisión
- **WHEN** Wonderland lo rechaza y retiene la reserva con el motivo «La referencia no se lee»
- **THEN** en pocos segundos se abre el modal con ese motivo y, al pulsar «Volver a ingresar mis datos de pago para Wonderland», queda a la vista el bloque de Wonderland
