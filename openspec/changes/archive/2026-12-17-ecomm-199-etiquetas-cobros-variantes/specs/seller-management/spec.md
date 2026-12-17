## ADDED Requirements

### Requirement: Modalidades de cobro reflejan lo guardado
Los interruptores de modalidades de cobro y billeteras SHALL mostrar lo que el taller tiene guardado y SHALL cambiar al pulsarlos. El valor elegido SHALL enviarse al guardar.

#### Scenario: Modalidades del registro
- **GIVEN** un taller registrado con PayPal y transferencia
- **WHEN** abre Mi almacén, pestaña Cobros
- **THEN** esos dos interruptores están activados y «Pago en local» no
