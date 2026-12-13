## MODIFIED Requirements

### Requirement: Un PDF con varios ingresos
Etiquetas SHALL poder imprimir en un solo PDF los QR ya emitidos de varios ingresos, incluidos varios de la misma variante, sin repetir un ingreso. Cada variante SHALL usar los QR de sus propios ingresos y no SHALL pedir más etiquetas que pares (o el doble con dos etiquetas por par). Los pares anulados no SHALL imprimirse. Cada ingreso SHALL quedar en el registro de reimpresiones. Desde los pares sin percha, el PDF SHALL llevar solo las cajas que siguen en recepción.

#### Scenario: Ingresos de la matriz de variantes
- **GIVEN** tres ingresos recién creados desde «Gestionar variantes»
- **WHEN** el almacenista abre el enlace «Imprimir etiquetas de las cajas»
- **THEN** un solo PDF lleva los QR de los tres ingresos, sin emitir QR nuevos

#### Scenario: Ingreso con una caja ya ubicada
- **GIVEN** dos ingresos de la talla 27, de 3 y 2 pares, con una caja ya en su percha
- **WHEN** el almacenista genera sus etiquetas desde los pares sin percha
- **THEN** el PDF lleva 4 etiquetas y ninguna es de la caja ubicada
