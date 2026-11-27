## MODIFIED Requirements

### Requirement: Lectura con la cámara del dispositivo
Los apartados de Bodega SHALL leer con la cámara el QR `SBX1:` o el código de barras con el SKU, con un recuadro que sigue al código detectado. Esto aplica a recepción y ajuste, ubicación del stock anterior, traslados, existencias, kardex y alistamiento. La lectura SHALL resolverse en el servidor solo con variantes y etiquetas del canal activo y no SHALL consumir la etiqueta; solo la validación del alistamiento SHALL registrarla.

#### Scenario: Ubicar un par escaneando su etiqueta
- **GIVEN** un bodeguero en Existencias con su celular
- **WHEN** escanea el QR de una caja de su almacén
- **THEN** la tabla se filtra por la variante e indica sus perchas y pares libres, sin marcar la etiqueta como usada

#### Scenario: Alistamiento continuo
- **GIVEN** un pedido pagado con una línea pendiente en `P-A02`
- **WHEN** el bodeguero pulsa el botón de QR de su tarjeta y escanea el QR de una caja de esa variante
- **THEN** se valida el par en `P-A02`, el recuadro se pone verde, se avisa «Par validado» y la cámara se cierra

#### Scenario: Código de otro almacén
- **GIVEN** un usuario del almacén A
- **WHEN** escanea el SKU o el QR de una variante del almacén B
- **THEN** se informa que no pertenece a su almacén y no se selecciona nada

#### Scenario: Par que no corresponde al pedido
- **GIVEN** la cámara abierta para el pedido A
- **WHEN** el bodeguero escanea la caja de una variante que el pedido A no tiene pendiente
- **THEN** toda la imagen se marca en rojo con «NO CORRESPONDE» y el motivo, suena un aviso, vibra el celular y no se registra el par

### Requirement: Buscador de líneas de alistamiento
Alistamiento SHALL listar los pedidos por alistar en tarjetas de una columna, con su estado, su avance y un botón con el icono de QR que abra la cámara para ese pedido. Un buscador SHALL filtrar por código del pedido, nombre o código del producto, variante o SKU. El pedido elegido SHALL mostrar sus perchas y permitir el ingreso con un lector.

#### Scenario: Buscar por producto
- **WHEN** el bodeguero escribe «botin 38» en el buscador de Alistamiento
- **THEN** ve solo las tarjetas de los pedidos con el Botín Urban talla 38 pendiente

#### Scenario: Elegir la percha
- **GIVEN** un pedido con la variante en `P-A01` y `P-A02`
- **WHEN** el bodeguero pulsa la fila de `P-A02` y escanea una caja de esa variante
- **THEN** el par se valida en `P-A02`
