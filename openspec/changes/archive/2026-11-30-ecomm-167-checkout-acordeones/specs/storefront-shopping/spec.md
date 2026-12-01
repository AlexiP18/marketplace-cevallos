## MODIFIED Requirements

### Requirement: Campo de cupón por taller en el pago
El bloque de cada taller del paso «Pago» SHALL ofrecer el campo «¿Tienes un cupón de {taller}?» abierto desde el inicio, junto al importe que se paga a ese taller, mientras esa parte se puede pagar. Con el cupón aplicado, SHALL mostrar el código, el descuento y la opción de quitarlo. Si el cupón no vale, SHALL mostrar el motivo junto al campo.

#### Scenario: Cupón de otro taller
- **WHEN** el comprador escribe en el bloque de Rossy un cupón de Wonderland
- **THEN** ve que el cupón no es de Rossy o no existe, y el importe no cambia

#### Scenario: Campo visible
- **WHEN** el comprador abre el bloque de Rossy
- **THEN** ve el campo del cupón sin tener que pulsar la pregunta

### Requirement: Volver a enviar el comprobante tras un rechazo
Si un taller rechaza el comprobante y retiene la reserva, el paso «Pago» y «Mis pedidos» SHALL abrir un modal con el motivo del taller, una vez por rechazo, y SHALL llevar al bloque de ese taller para volver a ingresar los datos de pago. El bloque SHALL mostrar el motivo. Mientras un comprobante está en revisión, el pago SHALL actualizarse sin recargar. Al enviar el comprobante nuevo, SHALL aparecer un aviso arriba a la derecha que diga que el pago se está revisando de nuevo.

#### Scenario: El taller rechaza mientras el comprador espera
- **GIVEN** un comprador en el paso «Pago» con el comprobante de Wonderland en revisión
- **WHEN** Wonderland lo rechaza y retiene la reserva con el motivo «La referencia no se lee»
- **THEN** en pocos segundos se abre el modal con ese motivo y, al pulsar «Volver a ingresar mis datos de pago para Wonderland», queda a la vista el bloque de Wonderland

#### Scenario: Comprobante reenviado
- **WHEN** el comprador envía el nuevo comprobante de Wonderland
- **THEN** ve arriba a la derecha «Tu pago se está revisando de nuevo» y el badge de Wonderland pasa a «En revisión»

## REMOVED Requirements

### Requirement: Pago por taller en pestañas
**Reason**: ECOMM-167 cambia las pestañas por acordeones, porque con muchos talleres las pestañas no cabían.
**Migration**: La reemplaza «Pago por taller en acordeones».

## ADDED Requirements

### Requirement: Pago por taller en acordeones
Con dos o más talleres, el paso «Pago» SHALL mostrar cada taller en un acordeón con su nombre, su importe y un badge de estado que explica el estado al pasar el cursor. SHALL abrirse primero el del primer taller con algo por hacer y, al pagar a un taller o enviar su comprobante, el del siguiente taller pendiente. Cerrar un acordeón no SHALL borrar un comprobante a medias.

#### Scenario: Pago en orden
- **GIVEN** Wonderland, Rossy y GUSMAR por pagar
- **WHEN** el comprador envía el comprobante de Wonderland
- **THEN** el badge de Wonderland pasa a «En revisión» y se abre el acordeón de Rossy

#### Scenario: Un comprobante rechazado
- **GIVEN** Wonderland pagado y el comprobante de Rossy rechazado
- **WHEN** el comprador llega al paso «Pago»
- **THEN** se abre el acordeón de Rossy con el badge «Rechazado», y el de Wonderland dice «Pagado»

### Requirement: Revisión con el medio de cada taller
Con varios talleres, el bloque «Método de pago» de la revisión SHALL mostrar una fila por taller con su nombre y el medio elegido, con su icono. «Editar» en cualquier bloque de la revisión SHALL abrir ese paso y desplazar la página hasta él.

#### Scenario: Cambiar la dirección
- **WHEN** el comprador pulsa «Editar» en la dirección de envío
- **THEN** se abre el paso de la dirección y la página sube hasta él
