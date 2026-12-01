## ADDED Requirements

### Requirement: Reporte del cliente al rechazar un pago
Después de «Rechazar y liberar reserva», el taller SHALL poder reportar al cliente. El reporte SHALL registrar un strike y abrir un caso con la evidencia del comprobante. Sin un comprobante rechazado, el servidor SHALL rechazar el reporte.

#### Scenario: Comprobante adulterado
- **WHEN** el despachador rechaza un comprobante, libera la reserva y reporta al cliente
- **THEN** el cliente recibe un strike y el GAD Cevallos ve el caso con la imagen del comprobante

### Requirement: Decisión final del GAD Cevallos
Solo el GAD Cevallos SHALL decidir los casos, con una nota. En un reporte SHALL poder mantener el strike, suspender la cuenta del cliente o anular el strike. Una cuenta suspendida SHALL quedar bloqueada hasta «Restituir acceso».

#### Scenario: Suspender la cuenta
- **GIVEN** un reporte de un cliente con 1 strike
- **WHEN** el GAD Cevallos decide suspender la cuenta
- **THEN** se cierran sus sesiones y, al ingresar, la tienda le dice que su cuenta está suspendida

### Requirement: Reclamo del cliente a un taller
El cliente SHALL poder reclamar al taller por un pedido suyo y pedir un strike para el taller. Un pedido SHALL admitir un solo reclamo abierto. El GAD Cevallos SHALL decidir si registra el strike al taller o desestima el reclamo, y el cliente SHALL ver la decisión.

#### Scenario: Pago válido rechazado
- **GIVEN** un cliente con un reclamo por un pago válido rechazado
- **WHEN** el GAD Cevallos le da la razón y anula el strike del cliente
- **THEN** el taller recibe un strike y el cliente ve la decisión en «Reputación»
