# Operación de bodega, perchas y kardex

## Purpose
Registrar recepción física, localizar pares y validar el alistamiento de pedidos en el canal de cada vendedor.

## Requirements

### Requirement: Perchas propias del almacén
El administrador del vendedor SHALL crear códigos de percha únicos dentro de su almacén. Cada percha SHALL ser una `StockLocation` asociada al canal del vendedor y SHALL mostrar los pares físicos que contiene.
La operación de perchas en el dashboard SHALL corresponder al personal del almacén del canal vendedor.

#### Scenario: Creación de una percha
- **GIVEN** un administrador en el canal de su almacén
- **WHEN** crea la percha `P-A01`
- **THEN** esta queda disponible para registrar ingresos y no se admite otra percha con el mismo código en ese almacén

### Requirement: Recepción física RF-05
Un administrador o bodeguero SHALL recibir pares seleccionando una variante exacta, cantidad entera positiva y percha activa. La confirmación SHALL incrementar el stock físico de Vendure en esa ubicación y crear un movimiento con usuario y referencia de recepción en una transacción.

#### Scenario: Recepción del taller
- **GIVEN** una variante sin stock en la percha `P-A01`
- **WHEN** el bodeguero confirma cinco pares recibidos
- **THEN** la ubicación muestra cinco pares y el kardex registra un ajuste de entrada asociado al usuario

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

### Requirement: Traslado entre perchas
El bodeguero o administrador SHALL poder mover pares libres entre dos perchas de su canal con un motivo; el total del inventario SHALL permanecer igual y ambas ubicaciones SHALL quedar asentadas en el kardex.

#### Scenario: Reorganización de bodega
- **GIVEN** cuatro pares libres en `P-A01`
- **WHEN** el bodeguero traslada dos a `P-B02`
- **THEN** la primera percha queda con dos pares, la segunda recibe dos y el kardex registra la salida y la entrada

### Requirement: Alistamiento asistido RF-08
El sistema SHALL listar pedidos en estado de pago confirmado con variante, cantidad y percha asignada. El bodeguero SHALL escanear un QR individual emitido `SBX1:<uuid>` por cada caja; el servidor SHALL resolver su variante internamente y verificar canal, pedido, percha y cantidad asignada. Una lectura discrepante o no emitida SHALL mostrar un error.

#### Scenario: Disponibilidad de perchas activas
- **WHEN** se publica disponibilidad o se intenta una nueva reserva
- **THEN** Al reservar stock para un pedido nuevo y publicar disponibilidad, Vendure SHALL utilizar exclusivamente perchas activas del canal propietario. El stock anterior sin percha SHALL conservarse, pero no ofrecerse como disponible para una nueva reserva hasta regularizar su ubicación.

#### Scenario: QR equivocado
- **GIVEN** un pedido que requiere la variante 123 desde `P-A01`
- **WHEN** el bodeguero escanea una etiqueta individual de la variante 456
- **THEN** se rechaza la lectura y el par sigue pendiente

### Requirement: Bloqueo de despacho incompleto
Vendure SHALL rechazar la transición inicial y el envío de un fulfillment si faltan pares escaneados, no existen asignaciones a perchas activas del almacén o el pedido no está en un estado de pago válido. No SHALL existir una excepción que permita despachar stock anterior sin percha desde la API nativa.

#### Scenario: Cierre prematuro
- **GIVEN** una línea de dos pares con un solo QR validado
- **WHEN** un usuario intenta crear su fulfillment
- **THEN** se impide la transición a `Pending` y no se descuenta el segundo par del inventario

### Requirement: Kardex operativo RF-10
El administrador SHALL consultar los movimientos de stock de Vendure en orden cronológico descendente, con fecha, variante, percha o ubicación, tipo, cantidad, usuario cuando exista y saldo físico y reservado resultante. SHALL poder filtrar por fechas, SKU o código de modelo, tipo y usuario. Los movimientos no SHALL tener opciones de edición o borrado; las correcciones SHALL generar un nuevo ajuste justificado por un administrador.

#### Scenario: Corrección de merma
- **GIVEN** una percha con diez pares físicos y sin reservas
- **WHEN** un administrador registra una merma de un par con motivo
- **THEN** el stock queda en nueve y aparece un nuevo asiento con su identidad y motivo

### Requirement: Aislamiento por canal
Las consultas y mutaciones de bodega SHALL exigir sesión y SHALL limitar perchas, variantes y pedidos al canal activo del vendedor, salvo la consulta del superadministrador dentro de un canal seleccionado.

#### Scenario: Percha de otro negocio
- **GIVEN** un bodeguero del vendedor A
- **WHEN** intenta registrar una recepción en una percha del vendedor B
- **THEN** la operación se rechaza sin cambiar ninguna existencia

### Requirement: Validación de comprobantes RF-07
El despachador o administrador SHALL adjuntar un comprobante JPG, PNG o PDF de hasta 512 KB, con referencia, institución e importe exacto del pedido. El archivo SHALL guardarse en la base de datos con acceso por canal, sin URL pública. Aprobar SHALL registrar un pago manual confirmado y comprometer la reserva. «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» SHALL ir juntos; el motivo SHALL pedirse solo al elegir un rechazo, con confirmación.

#### Scenario: Aprobación y liberación de reservas
- **WHEN** se intenta registrar, aprobar o rechazar un pago del almacén
- **THEN** La mutación nativa addManualPaymentToOrder SHALL rechazarse por API para impedir omitir el comprobante, incluso si se utiliza un alias o el nombre de una pasarela. Las llamadas internas que distribuyen un pago verificado entre subórdenes SHALL conservarse. Aprobar el pago no SHALL descontar físicamente el mismo par antes del fulfillment; la salida física única se registra al despachar conforme RF-09. El rechazo SHALL exigir motivo. Liberar la reserva SHALL cancelar el pedido. El registro SHALL conservar usuario y fecha de la decisión.

#### Scenario: Rechazo de comprobante
- **GIVEN** un comprobante pendiente en el canal del almacén
- **WHEN** el despachador pulsa «Rechazar y liberar reserva», escribe el motivo y confirma
- **THEN** el pedido se cancela, se libera la reserva mediante Vendure y se conserva el comprobante y la decisión

#### Scenario: Revisión sin rechazar
- **WHEN** el despachador abre un comprobante por revisar
- **THEN** ve «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva», cada uno con lo que provoca, sin el campo del motivo hasta elegir un rechazo

### Requirement: Despacho y nota de entrega RF-09
El despacho SHALL tener transportista, guía, costo, peso, valor del paquete y una guía de remisión, una de envío y una factura adjuntas, como máximo una de cada tipo, que SHALL poder enviarse al comprador. «Por despachar» SHALL mostrar primero los alistados, en el orden en que se terminaron, con «Listo». El servidor SHALL exigir pago confirmado y todos los pares escaneados. Al despachar SHALL avisarse el éxito. El dashboard SHALL generar la nota PDF de entrega.

#### Scenario: Despacho incompleto
- **GIVEN** un pedido pagado con pares sin validar
- **WHEN** se intenta confirmar el despacho
- **THEN** se rechaza la operación sin crear un fulfillment

#### Scenario: Nota de entrega de un pedido despachado
- **GIVEN** un pedido en Shipped con transportista y guía
- **WHEN** el despachador descarga la nota de entrega
- **THEN** el PDF muestra el cliente, la dirección, el pedido, la tabla de pares con el total, el transportista, la guía y las líneas «Entregado por» y «Recibí conforme (nombre y cédula)»

#### Scenario: Documentos al cliente
- **GIVEN** un pedido pagado con su guía de remisión, la guía de envío del transportista y la factura en XML adjuntas
- **WHEN** el despachador confirma el despacho con «Enviar al cliente»
- **THEN** el comprador recibe un correo con los tres documentos adjuntos, y la ficha registra cuándo se envió

#### Scenario: Orden de «Por despachar»
- **GIVEN** el pedido A alistado a las 11:00, el pedido B alistado a las 12:00 y el pedido C con 1 de 3 pares
- **WHEN** el despachador abre «Por despachar»
- **THEN** ve A y B con el chip «Listo», en ese orden, y después C con «Alistando 1/3»

#### Scenario: Despacho confirmado
- **WHEN** el despachador confirma el despacho del pedido X
- **THEN** ve «Pedido X despachado correctamente» y el pedido queda abierto en «Despachados»

#### Scenario: Segundo documento del mismo tipo
- **GIVEN** un pedido con su factura electrónica adjunta
- **WHEN** el despachador intenta adjuntar otra factura
- **THEN** el servidor la rechaza con «Ya adjuntaste la factura electrónica de este pedido. Quítala para adjuntar otra.»

### Requirement: Etiquetas individuales
Cada etiqueta QR generada SHALL tener un identificador individual. Una etiqueta ya escaneada SHALL rechazarse en lecturas posteriores, incluso para otro pedido. Las etiquetas antiguas sin identificador individual SHALL requerir reimpresión para nuevas validaciones.

#### Scenario: Reutilización de una etiqueta
- **GIVEN** una etiqueta individual ya escaneada para un pedido
- **WHEN** se vuelve a escanear para el mismo pedido u otro
- **THEN** se rechaza la lectura sin incrementar los pares validados

### Requirement: Regularización de ubicaciones anteriores con reservas
El administrador SHALL poder vincular una ubicación anterior exclusiva del almacén a un código de percha sin cambiar sus cantidades, asignaciones ni movimientos históricos. El servidor SHALL rechazar ubicaciones compartidas con otro vendedor o con existencias ajenas. Las líneas antiguas sin percha SHALL permanecer visibles en Alistamiento con un aviso y bloqueo de despacho hasta su regularización.

#### Scenario: Reserva anterior en ubicación exclusiva
- **GIVEN** una ubicación del almacén con pares físicos y reservados, sin percha
- **WHEN** el administrador la vincula a una nueva percha
- **THEN** conserva stock, reserva y referencias de ubicación, y el pedido puede alistarse con las mismas asignaciones y controles QR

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

### Requirement: Aviso de comprobantes por revisar
Cada compra nueva, comprobante enviado y pago confirmado SHALL crear un aviso en Notificaciones con enlace al pedido. El dashboard SHALL consultarlos cada pocos segundos: compras y comprobantes SHALL abrir un modal, también con el dashboard abierto; un pago confirmado, un mensaje flotante, salvo que lo aprobara el mismo usuario. La campana, Notificaciones y Pagos y despacho SHALL actualizarse sin recargar. Los comprobantes SHALL listarse en pestañas con vista previa.

#### Scenario: Comprobante recibido
- **GIVEN** un pedido del taller pendiente de pago
- **WHEN** el cliente envía su comprobante
- **THEN** en menos de un minuto el administrador o despachador del taller ve en la campana «1 comprobante de pago por revisar», con un botón que abre Pagos y despacho

#### Scenario: Inicio de sesión con pagos por revisar
- **GIVEN** dos comprobantes por revisar
- **WHEN** el administrador del almacén inicia sesión
- **THEN** un modal le avisa «Tienes 2 pagos por revisar» y lo lleva a Pagos y despacho; no vuelve a aparecer en esa sesión

#### Scenario: Compra con el dashboard abierto
- **GIVEN** el almacenista con el dashboard abierto en cualquier página
- **WHEN** un comprador reserva un pedido de su taller
- **THEN** en menos de 20 segundos se abre el modal «Nueva compra · pedido …» con «Ver pedido», y el aviso aparece en Notificaciones sin recargar

#### Scenario: Encontrar el pedido
- **WHEN** el despachador abre Pagos y despacho, o el enlace del correo
- **THEN** el comprobante que llegó primero aparece arriba en «Por revisar», con su imagen en la vista previa; desde el correo queda seleccionado

#### Scenario: Otro taller o comprobante resuelto
- **WHEN** el comprobante es de otro almacén, o ya fue aprobado o rechazado
- **THEN** no cuenta en la alerta

#### Scenario: Aprobar el pago
- **WHEN** el despachador aprueba el pago del pedido X
- **THEN** arriba a la derecha aparece «Pago del pedido X aprobado: pasó a Despacho» y no se abre el modal «Pago confirmado»

### Requirement: Extensión del plazo de pago por acuerdo
El administrador o despachador del almacén dueño de un pedido pendiente de pago SHALL poder extender el plazo de su reserva cuando lo acuerda con el comprador: de 1 a 72 horas desde ese momento, antes de que venza y con el acuerdo escrito. El sistema SHALL registrar quién, cuándo, desde qué plazo, hasta cuál y por qué, y SHALL reprogramar el vencimiento. Un pedido ya vencido o cancelado no SHALL reabrirse.

#### Scenario: Acuerdo antes de vencer
- **GIVEN** un pedido del taller pendiente de pago, con la reserva vigente
- **WHEN** el despachador elige 24 horas y escribe «Paga mañana por transferencia, acordado por WhatsApp»
- **THEN** la reserva vence 24 horas después, queda el registro de la extensión y el contador de la tienda muestra el nuevo plazo

#### Scenario: Reserva vencida u otro taller
- **WHEN** se intenta extender una reserva ya vencida, o la de un pedido de otro almacén
- **THEN** la operación se rechaza y la reserva no cambia

### Requirement: Buscador de líneas de alistamiento
Alistamiento SHALL listar los pedidos por alistar en tarjetas de una columna, con su estado, su avance, la foto de sus zapatos y un botón con el icono de QR que abra la cámara para ese pedido. Un buscador SHALL filtrar por código del pedido, nombre o código del producto, variante o SKU. El pedido elegido SHALL mostrar sus perchas y la foto de cada calzado, y permitir el ingreso con un lector.

#### Scenario: Buscar por producto
- **WHEN** el bodeguero escribe «botin 38» en el buscador de Alistamiento
- **THEN** ve solo las tarjetas de los pedidos con el Botín Urban talla 38 pendiente

#### Scenario: Elegir la percha
- **GIVEN** un pedido con la variante en `P-A01` y `P-A02`
- **WHEN** el bodeguero pulsa la fila de `P-A02` y escanea una caja de esa variante
- **THEN** el par se valida en `P-A02`

### Requirement: Contador de la reserva arriba en Pagos y despacho
En la revisión de pagos de Pagos y despacho, el tiempo, el cliente y el comprobante SHALL ir en las pestañas «Tiempo», «Cliente» y «Comprobante». «Tiempo» SHALL ir primero, con el contador de la reserva seguido de «Extender el plazo de pago», y SHALL elegirse por defecto en un pedido por pagar. El contador SHALL mostrar el tiempo que queda, la hora de vencimiento, una barra de avance y la urgencia con texto y color. Las decisiones de revisión SHALL seguir visibles bajo las pestañas.

#### Scenario: Pedido por pagar
- **WHEN** el despachador abre un pedido pendiente de pago
- **THEN** ve la pestaña «Tiempo» con el contador y «Extender el plazo de pago», y las pestañas «Cliente» y «Comprobante» a su lado

#### Scenario: Revisar el comprobante
- **GIVEN** un pedido con el comprobante por revisar
- **WHEN** el despachador elige la pestaña «Comprobante»
- **THEN** ve los datos y la imagen del comprobante, y debajo «Aprobar pago» y los dos rechazos

### Requirement: Tiempo rápido desde el contador
Los botones +10 min, +30 min y +1 h del contador SHALL sumar ese tiempo al plazo actual de una reserva pendiente del canal, sin pasar de 72 horas desde ahora. Cada suma SHALL quedar en el historial de extensiones, sin correo al comprador; «Extender el plazo de pago» SHALL seguir avisando por correo.

#### Scenario: Sumar 10 minutos
- **GIVEN** una reserva pendiente que vence en 3 minutos
- **WHEN** el despachador pulsa +10 min
- **THEN** la reserva vence 13 minutos después, el contador lo muestra y el comprador no recibe correo

#### Scenario: Tope de 72 horas
- **GIVEN** una reserva que vence en 71 horas y 40 minutos
- **WHEN** el despachador pulsa +30 min
- **THEN** el servidor lo rechaza porque el plazo pasaría de 72 horas desde ahora

### Requirement: Aviso en vivo solo de compras activas
El modal de avisos del almacén SHALL listar solo compras activas: «Nueva compra» y «Comprobante por revisar» mientras el pedido espera el pago, y «Pago confirmado» hasta que se despacha. No SHALL listar pedidos despachados, entregados ni cancelados; Notificaciones SHALL conservar el historial. Al entrar al dashboard, el modal SHALL abrirse una vez por inicio de sesión con todos los avisos activos sin leer.

#### Scenario: Pedido ya despachado
- **GIVEN** un aviso «Nueva compra» sin leer de un pedido que ya se despachó
- **WHEN** el almacenista entra al dashboard
- **THEN** el modal no lo muestra y el aviso sigue en Notificaciones

#### Scenario: Volver a entrar en la misma pestaña
- **GIVEN** una compra que espera el pago y el almacenista que ya vio el modal
- **WHEN** cierra sesión y vuelve a entrar en la misma pestaña del navegador
- **THEN** el modal vuelve a abrirse con esa compra

### Requirement: Productos en las tarjetas de Pagos y despacho
Cada tarjeta de pedido de Pagos y despacho SHALL mostrar los productos de la compra con su cantidad (hasta tres y cuántos más hay).

#### Scenario: Pedido con cuatro productos
- **WHEN** el despachador ve un pedido con cuatro productos
- **THEN** la tarjeta muestra los tres primeros con su cantidad y «y 1 producto(s) más»

### Requirement: Rechazo que retiene la reserva
«Rechazar y retener reserva» SHALL rechazar el comprobante con su motivo sin cancelar el pedido: los pares SHALL seguir reservados y el plazo no SHALL cambiar. El pedido SHALL aceptar un comprobante nuevo del comprador o del taller, y ese comprobante SHALL volver a avisar al almacén.

#### Scenario: Referencia ilegible
- **GIVEN** un comprobante pendiente con la referencia ilegible y la reserva hasta las 18:00
- **WHEN** el despachador lo rechaza con «Rechazar y retener reserva» y el motivo «La referencia no se lee»
- **THEN** el pedido sigue esperando el pago con sus pares hasta las 18:00 y figura como «Rechazado · esperando otro comprobante»

### Requirement: Zapatos por escanear en el modal de la cámara
El modal «Escanear pares» SHALL mostrar, junto a la cámara, los zapatos del pedido con su foto, producto, variante, SKU, la percha pendiente y cuántos pares faltan. Sin foto, SHALL mostrar un icono en su lugar.

#### Scenario: Pedido con dos modelos
- **GIVEN** un pedido con 2 pares de Botín Urban 38 y 1 de Samba 40, con un Botín ya validado
- **WHEN** el bodeguero abre «Escanear pares»
- **THEN** ve el Samba 40 y el Botín Urban 38 con sus fotos y «0 de 1 pares» y «1 de 2 pares»

### Requirement: Decisiones de revisión legibles
Los botones «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» SHALL leerse completos en cualquier ancho: en una columna cuando el bloque es angosto y en tres columnas cuando hay espacio.

#### Scenario: Pantalla de 1280 px
- **WHEN** el despachador revisa un comprobante con la vista previa abierta
- **THEN** ve los tres botones con su texto completo, sin salirse del bloque

### Requirement: Modal de compra pagada al instante
Cuando el pago del pedido de un taller quede confirmado sin que lo apruebe el almacén en esa pestaña (por ejemplo, con PayPal), el dashboard del almacén SHALL abrir el modal de avisos de compra, con el aviso «Pago confirmado» y el medio de pago.

#### Scenario: Compra con PayPal
- **GIVEN** un almacenista con el dashboard abierto
- **WHEN** un comprador paga su parte con PayPal
- **THEN** en la siguiente consulta se abre el modal con «Pago confirmado · pedido X» y «Pagado con PayPal»

### Requirement: Atributos del par en Alistamiento
La tabla del pedido en Alistamiento y el modal de escaneo SHALL mostrar, por cada producto, su talla, color, capellada y suela por separado, además del nombre, el código y el SKU.

#### Scenario: Buscar el par en la percha
- **WHEN** el almacenista abre un pedido en Alistamiento
- **THEN** cada fila muestra, por ejemplo, «Talla 37 · Color Rosa · Capellada Cuero · Suela Goma»

### Requirement: Documentos obligatorios para despachar
El despacho de un pedido de taller SHALL exigir la guía de remisión, la guía de envío y la factura electrónica del pedido. El servidor SHALL rechazarlo si falta alguno, y el formulario SHALL indicar cuáles faltan. En un envío comunitario, el taller SHALL adjuntar solo su factura electrónica para entregar al almacén de turno, y el almacén de turno SHALL adjuntar las dos guías y su factura para despachar el envío.

#### Scenario: Falta la factura
- **GIVEN** un pedido alistado con las dos guías adjuntas
- **WHEN** el almacenista intenta confirmar el despacho
- **THEN** el formulario indica que falta la factura electrónica y el servidor no registra el despacho

#### Scenario: Envío comunitario sin la guía de envío del turno
- **GIVEN** un envío comunitario con todos los talleres entregados y sin la guía de envío del almacén de turno
- **WHEN** el almacén de turno intenta confirmar el despacho
- **THEN** el sistema indica que falta la guía de envío y no despacha
