## MODIFIED Requirements

### Requirement: Ubicación del stock anterior
El administrador SHALL poder trasladar pares libres desde una ubicación anterior sin percha a una percha propia, sin aumentar el stock total y sin mover unidades reservadas.
Los ajustes directos por la mutación nativa de variantes SHALL rechazarse para toda variante que pertenezca a un taller, tenga o no perchas; los movimientos físicos SHALL pasar por Bodega. El dashboard SHALL distinguir el stock en percha, que se vende, del stock sin ubicar, que no se vende.

#### Scenario: Traslado de existencias
- **GIVEN** tres pares libres en una ubicación anterior
- **WHEN** se ubican dos en `P-A01`
- **THEN** se descuentan dos del origen, se añaden dos al destino y ambos asientos quedan en el kardex

#### Scenario: Taller sin perchas
- **GIVEN** un taller que todavía no tiene perchas
- **WHEN** su administrador intenta cambiar el stock desde el detalle de la variante
- **THEN** el servidor rechaza el ajuste e indica registrar el stock en Bodega con una percha
