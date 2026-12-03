## MODIFIED Requirements

### Requirement: Lectura con la cámara del dispositivo
Los apartados de Bodega SHALL leer con la cámara el QR `SBX1:` o el código de barras con el SKU, con un recuadro que sigue al código detectado. Esto aplica a recepción y ajuste, ubicación del stock anterior, traslados, existencias, kardex y alistamiento. La lectura SHALL resolverse en el servidor solo con variantes y etiquetas del canal activo y no SHALL consumir la etiqueta; solo la validación del alistamiento SHALL registrarla.

#### Scenario: Ubicar un par escaneando su etiqueta
- **GIVEN** un bodeguero en Existencias con su celular
- **WHEN** escanea el QR de una caja de su almacén
- **THEN** la tabla se filtra por la variante e indica sus perchas y pares libres, sin marcar la etiqueta como usada

#### Scenario: Alistamiento continuo
- **GIVEN** un pedido pagado con una línea pendiente en `P-A02` y ninguna línea elegida
- **WHEN** el bodeguero escanea con la cámara el QR de una caja de esa variante
- **THEN** se selecciona la línea y la percha, el recuadro se pone verde, se avisa «Par validado» y la cámara se cierra

#### Scenario: Código de otro almacén
- **GIVEN** un usuario del almacén A
- **WHEN** escanea el SKU o el QR de una variante del almacén B
- **THEN** se informa que no pertenece a su almacén y no se selecciona nada

## ADDED Requirements

### Requirement: Buscador de líneas de alistamiento
«Línea de pedido» SHALL ser un buscador por código del pedido, nombre del producto, código del producto, variante o SKU, que muestre los pares validados de cada línea pendiente.

#### Scenario: Buscar por producto
- **WHEN** el bodeguero escribe «botin 38» en «Línea de pedido»
- **THEN** ve las líneas pendientes del Botín Urban talla 38, con su pedido y los pares validados
