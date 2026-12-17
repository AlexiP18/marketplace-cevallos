## ADDED Requirements

### Requirement: Lectura de caja y percha con pistola 1D
Donde Bodega lee una caja (ubicar, trasladar, contar, alistar, Control de pares y reetiquetado), SHALL aceptar su QR o su código de barras `SBC`; las dos lecturas de una misma caja SHALL contar como una. Donde lee una percha, SHALL aceptar su QR, su código visible o su código de barras `SBP`, que la etiqueta de percha SHALL imprimir. Un código de barras con el SKU leído donde hace falta la caja SHALL rechazarse con un mensaje que pida el QR de esa etiqueta.

#### Scenario: Ubicar con una pistola 1D
- **GIVEN** una percha con su etiqueta y una caja con su etiqueta impresa desde ECOMM-207
- **WHEN** el bodeguero lee el código de barras de la percha, elige la posición y lee el código de barras de la caja
- **THEN** la caja queda ubicada en esa posición, igual que con su QR

#### Scenario: Etiqueta anterior con el SKU
- **WHEN** el bodeguero lee en «Ubicar cajas» el código de barras con el SKU de una etiqueta anterior
- **THEN** no se ubica nada y el mensaje pide leer el QR de esa etiqueta

## MODIFIED Requirements

### Requirement: Lectura con la cámara del dispositivo
Los apartados de Bodega SHALL leer con la cámara el QR `SBX1:`, el código de barras de la caja `SBC` o el código de barras con el SKU, con un recuadro que sigue al código detectado. Esto aplica a recepción y ajuste, ubicación del stock anterior, traslados, existencias, kardex y alistamiento. La lectura SHALL resolverse en el servidor solo con variantes y etiquetas del canal activo y no SHALL consumir la etiqueta; solo la validación del alistamiento SHALL registrarla.

#### Scenario: Ubicar un par escaneando su etiqueta
- **GIVEN** un bodeguero en Existencias con su celular
- **WHEN** escanea el QR de una caja de su almacén
- **THEN** la tabla se filtra por la variante e indica sus perchas y pares libres, sin marcar la etiqueta como usada

#### Scenario: Alistamiento continuo
- **GIVEN** un pedido pagado con una línea pendiente en `P-A02`
- **WHEN** el bodeguero pulsa el botón de QR de su tarjeta y escanea el QR o el código de barras de una caja de esa variante
- **THEN** se valida el par en `P-A02`, el recuadro se pone verde, se avisa «Par validado» y la cámara se cierra

#### Scenario: Código de otro almacén
- **GIVEN** un usuario del almacén A
- **WHEN** escanea el SKU o el QR de una variante del almacén B
- **THEN** se informa que no pertenece a su almacén y no se selecciona nada

#### Scenario: Par que no corresponde al pedido
- **GIVEN** la cámara abierta para el pedido A
- **WHEN** el bodeguero escanea la caja de una variante que el pedido A no tiene pendiente
- **THEN** toda la imagen se marca en rojo con «NO CORRESPONDE» y el motivo, suena un aviso, vibra el celular y no se registra el par
