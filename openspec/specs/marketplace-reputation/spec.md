# marketplace-reputation Specification

## Purpose
Reputación del marketplace: hasta 3 strikes por taller (los registra el GAD Cevallos) y por cliente (los registran los talleres), con bloqueo del acceso al tercero y restitución decidida por el GAD Cevallos.

## Requirements

### Requirement: Strikes de los talleres
El GAD Cevallos (superadministrador) SHALL registrar strikes a un taller aprobado, con un motivo de la lista y una descripción de al menos 10 caracteres, hasta un máximo de 3 vigentes. Con el tercero, el taller SHALL quedar bloqueado: se cierran las sesiones de su dueño y de su personal, no entra al panel, su tienda deja de mostrarse y recibe un correo con los strikes. El taller SHALL ver sus strikes en su panel.

#### Scenario: Tercer strike
- **GIVEN** un taller activo con 2 strikes vigentes
- **WHEN** el GAD Cevallos le registra otro
- **THEN** el taller queda bloqueado, se cierran sus sesiones y, al intentar entrar, ve que acumuló 3 strikes y debe acercarse al GAD Cevallos

### Requirement: Restitución del acceso de un taller
Solo el GAD Cevallos SHALL restituir el acceso de un taller bloqueado, con una nota de su decisión. Los strikes vigentes SHALL quedar resueltos en el historial y el taller SHALL volver a estar activo. Aprobar el taller desde Vendedores no SHALL reactivarlo.

#### Scenario: Restituir el acceso
- **GIVEN** un taller bloqueado por 3 strikes
- **WHEN** el GAD Cevallos restituye su acceso con una nota
- **THEN** el taller vuelve a estar activo con 0 strikes vigentes, y los 3 quedan resueltos en el historial con esa nota

#### Scenario: Aprobar no reactiva
- **WHEN** el superadministrador intenta aprobar un taller bloqueado desde Vendedores
- **THEN** el servidor lo rechaza y le indica restituirlo desde Reputación

### Requirement: Strikes de los clientes
Cada taller SHALL registrar strikes al cliente de un pedido suyo ya confirmado (no un carrito), con un motivo de la lista y una descripción. Un pedido SHALL admitir un solo strike vigente, y un taller SHALL tener como máximo un strike vigente por cliente, sea de un reporte o registrado a mano. El GAD Cevallos no SHALL registrar strikes a clientes. El cliente SHALL ver en Mi cuenta → Reputación sus strikes, el taller, el pedido y el motivo.

#### Scenario: Un strike por pedido
- **GIVEN** un pedido con un strike vigente
- **WHEN** el taller intenta registrar otro por el mismo pedido
- **THEN** el servidor lo rechaza

#### Scenario: Un strike vigente por cliente
- **GIVEN** un cliente con un strike vigente del taller A por un pedido
- **WHEN** el taller A intenta registrarle otro por un pedido distinto
- **THEN** el servidor lo rechaza hasta que el primero se anule o se resuelva

#### Scenario: Carrito
- **WHEN** un taller busca un pedido que todavía es un carrito
- **THEN** no lo encuentra para registrar un strike

### Requirement: Bloqueo de la cuenta del cliente
Los strikes de un cliente SHALL sumarse aunque vengan de talleres distintos, hasta un máximo de 3. Con el tercero se SHALL cerrar sus sesiones; la tienda no SHALL dejarlo iniciar sesión y SHALL indicarle que se acerque al GAD Cevallos, y no SHALL pasar a pagar un pedido.

#### Scenario: Strikes de varios talleres
- **GIVEN** un cliente con un strike del taller A y otro del taller B
- **WHEN** el taller A le registra un strike por otro pedido
- **THEN** la cuenta del cliente queda bloqueada y, al iniciar sesión con su contraseña correcta, la tienda le dice que se acerque al GAD Cevallos

### Requirement: Anular y restituir strikes
El taller SHALL poder retirar un strike que registró a un cliente y el GAD Cevallos anular cualquiera, con un motivo, mientras el destinatario no esté bloqueado. Un strike anulado SHALL dejar de contar y quedar en el historial. Con el destinatario bloqueado, solo «Restituir acceso» del GAD Cevallos SHALL levantar el bloqueo.

#### Scenario: Retirar un strike por error
- **GIVEN** un cliente con 1 strike del taller A
- **WHEN** el taller A lo retira con el motivo «el pago sí llegó»
- **THEN** el cliente queda con 0 strikes vigentes y el historial muestra el strike anulado con ese motivo

#### Scenario: Cliente bloqueado
- **GIVEN** un cliente bloqueado por 3 strikes
- **WHEN** el taller intenta retirar uno de sus strikes
- **THEN** el servidor lo rechaza: solo el GAD Cevallos revisa su caso

### Requirement: Reporte del cliente al rechazar un pago
Después de «Rechazar y liberar reserva», el administrador del taller SHALL poder reportar al cliente; el despachador y el superadministrador no SHALL hacerlo. El reporte SHALL registrar un strike y abrir un caso con la evidencia del comprobante y el total del pedido. Sin un comprobante rechazado, o con un strike vigente del mismo taller a ese cliente, el servidor SHALL rechazar el reporte.

#### Scenario: Comprobante adulterado
- **WHEN** el administrador del taller rechaza un comprobante, libera la reserva y reporta al cliente
- **THEN** el cliente recibe un strike y el GAD Cevallos ve el caso con la imagen del comprobante

#### Scenario: Segundo reporte del mismo taller
- **GIVEN** un cliente con un strike vigente del taller A
- **WHEN** el taller A intenta reportarlo por otro pedido
- **THEN** el servidor lo rechaza hasta que ese strike se anule o se resuelva

#### Scenario: Despachador
- **WHEN** el despachador rechaza un comprobante y libera la reserva
- **THEN** no ve el modal de reporte y el servidor rechaza el reporte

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

### Requirement: Pedido y comprobante en el caso
Un caso por decidir SHALL mostrar al GAD Cevallos la imagen o el PDF del comprobante con sus datos, los productos con foto, cantidad y precio, los importes y las fechas del pedido, el historial del cliente y del taller, y el otro caso del mismo pedido. En un pedido cancelado, las cantidades y el total SHALL ser los de la compra. Solo el superadministrador SHALL leer estos datos.

#### Scenario: Reclamo por un pago rechazado
- **GIVEN** un reclamo por un pedido cancelado de 1 par y $27,60
- **WHEN** el GAD Cevallos abre «Casos»
- **THEN** ve la imagen del comprobante, el producto con cantidad 1, el total de $27,60 y el motivo del rechazo

#### Scenario: Taller sin acceso
- **WHEN** un taller consulta el pedido o el comprobante de un caso
- **THEN** el servidor lo rechaza

#### Scenario: Pedido sin comprobante
- **GIVEN** un reclamo por un pedido sin comprobante
- **WHEN** el GAD Cevallos lo revisa
- **THEN** ve los productos y el aviso de que el cliente no envió un comprobante

### Requirement: Aviso de strike al taller
Cuando el GAD Cevallos registre un strike a un taller, un modal SHALL avisarlo a todo su personal en el dashboard, sin recargar y una sola vez por persona en ese navegador. SHALL mostrar el motivo, el pedido si lo hay, la descripción y cuántos strikes vigentes tiene. El enlace a Reputación SHALL aparecer solo a quien administra el taller. Un taller no SHALL ver los strikes de otro por esta vía.

#### Scenario: Dashboard abierto
- **GIVEN** una persona de bodega con el dashboard de su taller abierto
- **WHEN** el GAD Cevallos le registra un strike al taller
- **THEN** en menos de 30 segundos ve el modal con el motivo y «1 de 3 strikes vigentes»

#### Scenario: Dashboard cerrado
- **GIVEN** un strike registrado mientras el taller tenía el dashboard cerrado
- **WHEN** quien administra el taller entra ese mismo día
- **THEN** ve el modal con «Ver en Reputación»
