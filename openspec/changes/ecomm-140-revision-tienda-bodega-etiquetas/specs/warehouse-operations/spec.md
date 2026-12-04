## MODIFIED Requirements

### Requirement: Lectura con la cámara del dispositivo
Los apartados de Bodega SHALL leer con la cámara el QR `SBX1:` o el código de barras con el SKU, con un recuadro que sigue al código detectado. Esto aplica a recepción y ajuste, ubicación del stock anterior, traslados, existencias, kardex y alistamiento. La lectura SHALL resolverse en el servidor solo con variantes y etiquetas del canal activo y no SHALL consumir la etiqueta; solo la validación del alistamiento SHALL registrarla. En alistamiento, la cámara SHALL seguir abierta entre pares y el modal «Escanear pares» SHALL cerrarse solo cuando todos los pares del pedido estén validados.

#### Scenario: Ubicar un par escaneando su etiqueta
- **GIVEN** un bodeguero en Existencias con su celular
- **WHEN** escanea el QR de una caja de su almacén
- **THEN** la tabla se filtra por la variante e indica sus perchas y pares libres, sin marcar la etiqueta como usada

#### Scenario: Alistamiento continuo
- **GIVEN** un pedido pagado con tres pares pendientes
- **WHEN** el bodeguero pulsa el botón de QR de su tarjeta y escanea la caja del primer par
- **THEN** se valida el par, el recuadro se pone verde, se avisa «Par validado… Faltan 2 del pedido» y la cámara sigue abierta
- **AND** al validar el tercer par se avisa que el pedido quedó alistado y el modal se cierra

#### Scenario: Código de otro almacén
- **GIVEN** un usuario del almacén A
- **WHEN** escanea el SKU o el QR de una variante del almacén B
- **THEN** se informa que no pertenece a su almacén y no se selecciona nada

#### Scenario: Par que no corresponde al pedido
- **GIVEN** la cámara abierta para el pedido A
- **WHEN** el bodeguero escanea la caja de una variante que el pedido A no tiene pendiente
- **THEN** toda la imagen se marca en rojo con «NO CORRESPONDE» y el motivo, suena un aviso, vibra el celular y no se registra el par

### Requirement: Buscador de líneas de alistamiento
Alistamiento SHALL listar los pedidos por alistar en tarjetas de una columna, con el nombre del cliente, la fecha del pedido, el código, su estado, su avance, la foto de sus zapatos y un botón con el icono de QR que abra la cámara para ese pedido. Un buscador SHALL filtrar por cliente (sin distinguir tildes), código del pedido, nombre o código del producto, variante o SKU. El pedido elegido SHALL mostrar sus perchas y la foto de cada calzado, y permitir el ingreso con un lector.

#### Scenario: Buscar por producto
- **WHEN** el bodeguero escribe «botin 38» en el buscador de Alistamiento
- **THEN** ve solo las tarjetas de los pedidos con el Botín Urban talla 38 pendiente

#### Scenario: Buscar por cliente
- **WHEN** el bodeguero escribe «maria jose» en el buscador
- **THEN** ve la tarjeta del pedido de María José Peña, con su fecha

#### Scenario: Elegir la percha
- **GIVEN** un pedido con la variante en `P-A01` y `P-A02`
- **WHEN** el bodeguero pulsa la fila de `P-A02` y escanea una caja de esa variante
- **THEN** el par se valida en `P-A02`

## ADDED Requirements

### Requirement: Cliente en el modal de escaneo
El modal «Escanear pares» SHALL mostrar el nombre del cliente, el código y la fecha del pedido, la ciudad de envío, el teléfono y cuántos pares faltan.

#### Scenario: Abrir el escaneo
- **WHEN** el bodeguero pulsa el botón de QR del pedido de María José Peña
- **THEN** el modal muestra su nombre, el pedido, la fecha, la ciudad, el teléfono y «0 de 3 pares validados · faltan 3»

### Requirement: Recordatorio de pedidos por alistar y despachar al entrar
Al entrar al dashboard, una vez por inicio de sesión, el modal del almacén SHALL abrirse mientras haya comprobantes por revisar, pedidos pagados por alistar o pedidos alistados por despachar, contados desde los pedidos del almacén y no desde los avisos sin leer. SHALL listar cada pendiente con su cantidad y un enlace a Pagos y despacho, Alistamiento o la sección Despacho. Los comprobantes SHALL contarse solo para quien puede revisarlos.

#### Scenario: Pago con PayPal
- **GIVEN** un pedido pagado con PayPal y sin alistar, cuyo aviso ya se leyó
- **WHEN** el administrador del almacén inicia sesión
- **THEN** el modal muestra «1 pedido pagado por alistar» con «Ir a Alistamiento»
- **AND** vuelve a mostrarlo en el siguiente inicio de sesión mientras el pedido no se despache

### Requirement: Fecha del despacho en las tarjetas
Las tarjetas de «Despachados» en Pagos y despacho SHALL mostrar la fecha y la hora del despacho registrado.

#### Scenario: Pedido despachado
- **GIVEN** un pedido despachado el 3 dic 2026 a las 14:05
- **WHEN** el despachador abre la pestaña «Despachados»
- **THEN** su tarjeta muestra «Despachado el 3 dic 2026, 14:05»
