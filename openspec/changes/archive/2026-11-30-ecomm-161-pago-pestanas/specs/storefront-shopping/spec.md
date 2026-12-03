## MODIFIED Requirements

### Requirement: Campo de cupón por taller en el pago
El bloque de cada taller del paso «Pago» SHALL ofrecer «¿Tienes un cupón de {taller}?» junto al importe que se paga a ese taller, mientras esa parte se puede pagar. Con el cupón aplicado, SHALL mostrar el código, el descuento y la opción de quitarlo. Si el cupón no vale, SHALL mostrar el motivo junto al campo.

#### Scenario: Cupón de otro taller
- **WHEN** el comprador escribe en el bloque de Rossy un cupón de Wonderland
- **THEN** ve que el cupón no es de Rossy o no existe, y el importe no cambia

## ADDED Requirements

### Requirement: Pago por taller en pestañas
Con dos o más talleres, el paso «Pago» SHALL mostrar cada taller en su pestaña, con su nombre y un badge de estado (por pagar, en revisión, pagado o rechazado) que SHALL explicar el estado al pasar el cursor; la misma ayuda SHALL verse en el panel. SHALL abrirse primero la pestaña del primer taller con algo por hacer, y cambiar de pestaña no SHALL borrar un comprobante a medias.

#### Scenario: Un comprobante rechazado
- **GIVEN** Wonderland pagado y el comprobante de Rossy rechazado
- **WHEN** el comprador llega al paso «Pago»
- **THEN** se abre la pestaña de Rossy con el badge «Rechazado», y la de Wonderland dice «Pagado»
