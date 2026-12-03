## ADDED Requirements

### Requirement: Campo de cupón por taller en el pago
El bloque de cada taller del paso «Pago» SHALL ofrecer «¿Tienes un cupón de {taller}?» mientras esa parte se puede pagar. Con el cupón aplicado, SHALL mostrar el código, el descuento y la opción de quitarlo. Si el cupón no vale, SHALL mostrar el motivo junto al campo.

#### Scenario: Cupón de otro taller
- **WHEN** el comprador escribe en el bloque de Rossy un cupón de Wonderland
- **THEN** ve que el cupón no es de Rossy o no existe, y el importe no cambia
