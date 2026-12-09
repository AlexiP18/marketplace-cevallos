## MODIFIED Requirements

### Requirement: Validar la emisión antes del alistamiento
Una etiqueta de un PDF suelto SHALL habilitarse solo al terminar su PDF. Los QR de un ingreso de bodega SHALL habilitarse al registrarse el ingreso, porque cada uno respalda un par contado. El escaneo SHALL exigir un código habilitado del canal y la variante requeridos, que no valide un par de otro pedido vigente. El escaneo SHALL referenciar la emisión con clave foránea y restricción única.

#### Scenario: Código inventado o de otro almacén
- **WHEN** se escanea un UUID no emitido, un PDF incompleto o una etiqueta de otro canal
- **THEN** el alistamiento se rechaza sin incrementar pares escaneados

#### Scenario: Etiqueta anterior
- **WHEN** se escanea el formato anterior `PV:<id>:<uuid>`
- **THEN** se solicita regenerar la etiqueta; los escaneos históricos conservan su registro

#### Scenario: QR de un pedido cancelado
- **GIVEN** un QR que validó un par de un pedido luego cancelado
- **WHEN** se escanea para un pedido nuevo
- **THEN** el alistamiento lo acepta

## ADDED Requirements

### Requirement: Reimpresión de un ingreso con los mismos QR
Imprimir las etiquetas de un ingreso de bodega SHALL usar su mismo lote de códigos, sin crear QR nuevos. El servidor SHALL exigir que el lote sea del canal y que las etiquetas pedidas sean de su variante y no superen sus pares.

#### Scenario: Etiqueta dañada antes de pegarla
- **GIVEN** un ingreso de tres pares con sus etiquetas ya impresas
- **WHEN** el bodeguero vuelve a imprimir sus etiquetas
- **THEN** el PDF lleva los mismos tres QR y ningún código nuevo queda habilitado

#### Scenario: Más etiquetas que pares
- **WHEN** se piden cuatro etiquetas de un ingreso de tres pares
- **THEN** el servidor lo rechaza e indica cuántos pares tiene el ingreso
