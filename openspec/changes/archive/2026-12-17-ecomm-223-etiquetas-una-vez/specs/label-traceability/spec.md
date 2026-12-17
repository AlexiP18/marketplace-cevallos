## MODIFIED Requirements

### Requirement: Registro de reimpresiones
Una caja SHALL recibir su etiqueta impresa una sola vez. Reimprimir etiquetas ya impresas SHALL quedar solo para el Administrador. Cada impresión y cada reimpresión de las etiquetas de un ingreso SHALL registrar quién la hizo, cuándo y cuántas etiquetas salieron, en el momento de descargar o imprimir. El historial del par y la tabla de ingresos SHALL mostrarlo.

#### Scenario: Reimprimir un ingreso
- **WHEN** el Administrador reimprime las etiquetas de un ingreso
- **THEN** el historial de cada par del ingreso muestra la reimpresión con su nombre y la fecha

#### Scenario: Bodeguero con un enlace ya impreso
- **GIVEN** un ingreso con todas sus etiquetas impresas
- **WHEN** el bodeguero pide su vista previa
- **THEN** el sistema responde que ya se imprimieron y que solo el Administrador puede reimprimirlas
