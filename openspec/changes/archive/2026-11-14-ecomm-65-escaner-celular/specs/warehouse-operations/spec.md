## ADDED Requirements

### Requirement: Lectura con la cámara del dispositivo
Los apartados de Bodega SHALL permitir leer con la cámara del celular o de la computadora el QR individual `SBX1:` o el código de barras con el SKU. Esto aplica a recepción y ajuste, ubicación del stock anterior, traslado entre perchas, consulta de existencias, kardex y alistamiento. La lectura SHALL resolverse en el servidor solo con variantes y etiquetas emitidas del canal activo y no SHALL consumir la etiqueta. Solo la validación del alistamiento SHALL registrarla.

#### Scenario: Ubicar un par escaneando su etiqueta
- **GIVEN** un bodeguero en Existencias con su celular
- **WHEN** escanea el QR de una caja de su almacén
- **THEN** la tabla se filtra por la variante e indica sus perchas y pares libres, sin marcar la etiqueta como usada

#### Scenario: Alistamiento continuo
- **GIVEN** un pedido pagado con una línea pendiente en `P-A02` y ninguna línea elegida
- **WHEN** el bodeguero escanea con la cámara el QR de una caja de esa variante
- **THEN** se selecciona la línea y la percha, se valida el par y la cámara sigue abierta para la siguiente caja

#### Scenario: Código de otro almacén
- **GIVEN** un usuario del almacén A
- **WHEN** escanea el SKU o el QR de una variante del almacén B
- **THEN** se informa que no pertenece a su almacén y no se selecciona nada
