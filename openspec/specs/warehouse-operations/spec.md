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
Un administrador o bodeguero SHALL recibir pares de una variante exacta con una cantidad entera positiva. El ingreso SHALL entrar siempre a la recepción del almacén, sin venderse y sin pedir una percha, con un par con QR por unidad y asiento de usuario y referencia en una transacción. Repetir la misma clave de solicitud SHALL devolver el ingreso registrado sin volver a sumar.

#### Scenario: Recepción del taller
- **WHEN** el bodeguero confirma cinco pares recibidos
- **THEN** la recepción suma cinco pares con QR y el kardex registra un ajuste de entrada asociado al usuario

#### Scenario: Ingreso en recepción
- **WHEN** el bodeguero confirma tres pares sin elegir percha
- **THEN** quedan tres pares con QR en recepción, que no se venden hasta ubicarlos en una percha

#### Scenario: Ingreso con percha de destino
- **WHEN** el bodeguero registra el ingreso del taller
- **THEN** el formulario no pide percha, los pares quedan en recepción y la percha se elige al ubicar cada caja

#### Scenario: Reintento tras un corte
- **GIVEN** un ingreso de tres pares ya registrado con una clave
- **WHEN** el dashboard reenvía la misma solicitud
- **THEN** el servidor devuelve ese ingreso y el stock sigue en tres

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
El personal del almacén SHALL trasladar cajas con QR eligiendo en el dibujo la percha, el nivel y la columna de origen y de destino. Cada producto del origen SHALL mostrar su tope: todas sus cajas dentro de la misma percha, y solo las libres hacia otra. El motivo SHALL elegirse de una lista; «Otro motivo» SHALL exigir un texto. El traslado SHALL aplicarse entero o no aplicarse, sin cambiar el stock total, y quedar en el historial de cada par.

#### Scenario: Reorganización de bodega
- **GIVEN** tres cajas libres en el nivel 1, columna 1 de `P-A01`
- **WHEN** el bodeguero traslada dos al nivel 2, columna 3 de `P-B02`
- **THEN** cada percha muestra sus cajas nuevas, el kardex registra la salida y la entrada con el motivo, y el total no cambia

#### Scenario: Cambio de lugar en la misma percha
- **WHEN** el bodeguero traslada una caja a otro nivel de la misma percha
- **THEN** cambia su posición y el kardex no registra movimientos de stock

#### Scenario: Cajas reservadas
- **GIVEN** tres cajas en un lugar, una de ellas reservada para un pedido
- **WHEN** el bodeguero elige otra percha como destino
- **THEN** la cantidad tiene como tope dos cajas

#### Scenario: Una caja ya no está en el origen
- **WHEN** el bodeguero confirma un traslado que incluye una caja que otra persona movió
- **THEN** ninguna caja se traslada y ve cuántas ya no están ahí

#### Scenario: Pares con QR por cantidad
- **GIVEN** dos pares con QR en `P-A01`
- **WHEN** se pide al servidor trasladar uno por cantidad, sin decir qué caja
- **THEN** el servidor lo rechaza

### Requirement: Alistamiento asistido RF-08
El sistema SHALL listar pedidos con pago confirmado con variante, cantidad y percha asignada, y sus líneas en el orden de sus perchas. El bodeguero SHALL escanear un QR `SBX1:<uuid>` por caja. El servidor SHALL verificar canal, pedido, variante y cantidad asignada en la percha. Si el QR tiene par, SHALL usar la percha donde está y exigir que esté en percha.

#### Scenario: Disponibilidad de perchas activas
- **WHEN** se publica disponibilidad o se intenta una nueva reserva
- **THEN** Al reservar stock para un pedido nuevo y publicar disponibilidad, Vendure SHALL utilizar exclusivamente perchas activas del canal propietario. El stock anterior sin percha SHALL conservarse, pero no ofrecerse como disponible para una nueva reserva hasta regularizar su ubicación.

#### Scenario: QR equivocado
- **GIVEN** un pedido que requiere la variante 123 desde `P-A01`
- **WHEN** el bodeguero escanea una etiqueta individual de la variante 456
- **THEN** se rechaza la lectura y el par sigue pendiente

#### Scenario: Par todavía en recepción
- **WHEN** el bodeguero escanea el QR de un par que sigue en recepción
- **THEN** se rechaza la lectura y se indica ubicarlo primero en una percha

#### Scenario: Doble escaneo
- **GIVEN** un par ya validado para una línea
- **WHEN** se escanea otra vez para la misma línea
- **THEN** el servidor responde que ya estaba validado y no cuenta un par más

### Requirement: Bloqueo de despacho incompleto
Vendure SHALL rechazar la transición inicial y el envío de un fulfillment si faltan pares escaneados, no existen asignaciones a perchas activas del almacén o el pedido no está en un estado de pago válido. No SHALL existir una excepción que permita despachar stock anterior sin percha desde la API nativa.

#### Scenario: Cierre prematuro
- **GIVEN** una línea de dos pares con un solo QR validado
- **WHEN** un usuario intenta crear su fulfillment
- **THEN** se impide la transición a `Pending` y no se descuenta el segundo par del inventario

### Requirement: Kardex operativo RF-10
El administrador SHALL consultar los movimientos de stock de Vendure en orden cronológico descendente, con número de movimiento, fecha, variante, percha o ubicación, tipo, área, origen, destino, cantidad, usuario cuando exista y saldo físico y reservado resultante. Los movimientos no SHALL tener opciones de edición o borrado; las correcciones SHALL generar un nuevo ajuste justificado por un administrador.

#### Scenario: Corrección de merma
- **GIVEN** una percha con diez pares físicos y sin reservas
- **WHEN** un administrador registra una merma de un par con motivo
- **THEN** el stock queda en nueve y aparece un nuevo asiento con su identidad y motivo

### Requirement: Pestañas, filtros y columnas del Kardex
Los movimientos del Kardex SHALL verse en las pestañas «General», «Entradas», «Salidas» y «Ajustes», cada una con su cuenta. Los traslados y las reservas SHALL verse en «General». El Kardex SHALL mostrar cada tipo de movimiento con su área y su descripción. SHALL poder filtrar por fechas, SKU o código de modelo, tipo y usuario. SHALL poder elegir las columnas visibles, hasta dos columnas fijas y 10, 25, 50 o 100 filas por página.

#### Scenario: Traslado de recepción a una percha
- **GIVEN** un par en recepción
- **WHEN** el almacenista lo ubica en la percha P-A03
- **THEN** «General» muestra la salida con origen «Recepción» y destino «P-A03», y la entrada con los mismos lugares

#### Scenario: Pestaña de entradas
- **WHEN** el almacenista abre «Entradas»
- **THEN** ve los ingresos del taller con su orden de ingreso como origen, las devoluciones y las ventas canceladas, y ningún traslado

#### Scenario: Columnas y filas por página
- **WHEN** el almacenista oculta «Reservado», fija «N.º» y «Fecha» y elige 50 filas por página
- **THEN** la tabla muestra 50 movimientos con esas dos columnas fijas al desplazar a lo ancho, y lo recuerda al volver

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

### Requirement: Buscador y filtros en las listas de Pagos y despacho
Las listas «Por revisar», «Revisado», «Cancelado», «Por despachar» y «Despachados» SHALL tener un buscador por cliente, correo, celular, código, producto o fecha, sin distinguir tildes ni mayúsculas. «Filtros» SHALL ofrecer fecha, cliente y un valor propio de la pestaña. Con búsqueda o filtros activos, la lista SHALL mostrar cuántos pedidos coinciden y «Limpiar filtros». Los filtros MUST NOT cambiar qué pedidos ve cada canal.

#### Scenario: Valores de cada pestaña
- **WHEN** el despachador abre «Filtros»
- **THEN** la fecha ofrece hoy, últimos 7 días, últimos 30 días o un rango; el tercer filtro es el estado del comprobante en la revisión, el alistamiento en «Por despachar» y el transportista en «Despachados»

#### Scenario: Buscar por cliente
- **WHEN** el despachador escribe «penaloza» en «Por revisar»
- **THEN** ve solo los pedidos de Joel Peñaloza y «Mostrando 1 de 3»

#### Scenario: Despachados de la semana por transportista
- **WHEN** el despachador elige «Últimos 7 días» y el transportista «Servientrega» en «Despachados»
- **THEN** ve solo los pedidos despachados por Servientrega en los últimos 7 días

#### Scenario: Aviso que lleva a un pedido
- **GIVEN** filtros activos
- **WHEN** el despachador abre un pedido desde un aviso
- **THEN** los filtros se limpian y el pedido se ve seleccionado

### Requirement: Aviso de trabajo pendiente solo en el almacén
El modal de entrada «Tienes pedidos pendientes en tu almacén» SHALL mostrarse solo en el dashboard de un almacén. SHALL NOT mostrarse al superadministrador ni en el canal principal, y SHALL NOT consultarse antes de que carguen los permisos del canal activo.

#### Scenario: Superadministrador
- **GIVEN** pedidos pagados pendientes en varios talleres
- **WHEN** el superadministrador inicia sesión en el canal principal
- **THEN** no se abre el modal de pedidos pendientes

#### Scenario: Almacenista
- **GIVEN** un pedido pagado pendiente en su taller
- **WHEN** el almacenista inicia sesión
- **THEN** se abre el modal de pedidos pendientes una vez en esa sesión

### Requirement: Pares serializados con estado
Cada par con QR SHALL tener un estado: en recepción, en percha, alistado o despachado. SHALL tener también su ubicación actual. El QR SHALL NOT contener percha ni estado. Solo un par en percha SHALL venderse. Las transiciones permitidas SHALL ser: recepción a percha, percha a percha, percha a alistado, alistado a percha y alistado a despachado.

#### Scenario: Transición no permitida
- **WHEN** se intenta ubicar en una percha un par ya despachado
- **THEN** el servidor lo rechaza y el par conserva su estado

### Requirement: Ubicación por escaneo
El bodeguero o administrador SHALL ubicar un par escaneando su QR y luego el QR o el código visible de la percha. Desde recepción, el par SHALL pasar a la percha con dos asientos de suma cero. Desde otra percha, SHALL trasladarse igual. Escanear un par que ya está en esa percha SHALL NOT registrar nada. Un ingreso SHALL poder repartirse en varias perchas.

#### Scenario: Lote repartido
- **GIVEN** tres pares de un ingreso en recepción
- **WHEN** el bodeguero ubica dos en `P-A01` y uno en `P-B02` escaneándolos
- **THEN** los tres pares se venden y cada uno muestra su percha

### Requirement: Etiqueta escaneable de percha
Cada percha SHALL tener un código `SBS1:<uuid>` único, que no cambia si cambia su código visible. El dashboard SHALL imprimir etiquetas con ese QR y el código visible en grande.

#### Scenario: Percha nueva
- **WHEN** el administrador crea una percha
- **THEN** la percha recibe su código escaneable y aparece en «Imprimir etiquetas de perchas»

### Requirement: Liberación del alistamiento al cancelar
Al cancelarse un pedido completo, sus escaneos de alistamiento SHALL borrarse en la misma transacción, salvo los de líneas con un despacho vigente. Cada par alistado SHALL volver a su percha, y su QR SHALL poder validar otro pedido. La liberación SHALL quedar en el historial del par.

#### Scenario: Pedido cancelado tras alistar
- **GIVEN** un pedido pagado con dos pares escaneados
- **WHEN** se cancela el pedido
- **THEN** los dos pares vuelven a estar en percha y sus QR validan un pedido nuevo

### Requirement: Serialización del stock anterior
El bodeguero o administrador SHALL dar QR a pares sin QR de una percha, sin mover stock. El servidor SHALL rechazar más pares que las existencias sin QR de esa percha y variante. El dashboard SHALL listar, por percha y variante, las existencias sin QR y los QR que sobran.

#### Scenario: Conteo de una percha
- **GIVEN** cinco pares sin QR de una variante en `P-A01`
- **WHEN** el bodeguero les da QR
- **THEN** se crean cinco pares en percha con sus QR, el stock sigue en cinco y la fila desaparece de «Pares sin QR»

### Requirement: Historial inmutable de los pares
Cada cambio de un par SHALL registrar un evento con tipo, estados, ubicación, línea, actor y el asiento del kardex que lo acompañó. La base de datos SHALL rechazar la modificación o el borrado de esos eventos.

#### Scenario: Intento de editar el historial
- **WHEN** se intenta modificar o borrar un evento de un par
- **THEN** la base de datos rechaza la operación

### Requirement: Aislamiento de pares
El bodeguero o administrador SHALL aislar un par con QR como en cuarentena, dañado o impar, con un motivo. El par SHALL pasar a la ubicación de cuarentena del almacén, que no se vende, con dos asientos de suma cero. Un par alistado SHALL retirarse antes de su pedido. Solo el Administrador SHALL devolver a una percha un par aislado, escaneándolo junto con la percha.

#### Scenario: Par dañado en percha
- **GIVEN** un par en `P-A01`
- **WHEN** el bodeguero lo aísla como dañado
- **THEN** el par queda en cuarentena, deja de venderse y el total del inventario no cambia

#### Scenario: Par dañado al empacar
- **GIVEN** un par alistado para un pedido
- **WHEN** el bodeguero lo aísla en cuarentena
- **THEN** su escaneo se borra y el pedido pide otro par de la misma percha

### Requirement: Baja de pares
Solo el Administrador SHALL dar de baja un par con un motivo. Un par en percha que no aparece SHALL quedar perdido y un par aislado o en recepción SHALL quedar anulado; ambos descuentan un par. La baja SHALL NOT dejar menos pares que los reservados. Un par perdido que aparece SHALL volver a sumar al escanearlo en una percha.

#### Scenario: Par que no aparece
- **GIVEN** un par en percha que no está físicamente
- **WHEN** el Administrador lo registra como perdido
- **THEN** se descuenta un par del stock y el kardex registra la baja

#### Scenario: Anular sin aislar
- **WHEN** el Administrador intenta anular un par que está en percha
- **THEN** el sistema pide aislarlo primero como dañado o impar

### Requirement: Devoluciones y cambios de talla
El bodeguero o administrador SHALL registrar la devolución de un par despachado a una percha o a cuarentena, lo que suma un par. Su QR SHALL poder alistarse otra vez y el historial SHALL conservar el pedido. En un cambio de talla SHALL salir otro par en percha para la misma línea del pedido, lo que resta un par. El pedido y su pago SHALL NOT cambiar.

#### Scenario: Cambio de talla
- **GIVEN** un par despachado de talla 40
- **WHEN** el bodeguero registra la devolución a `P-A01` y escanea un par de talla 41 como cambio
- **THEN** la talla 40 suma un par en `P-A01` y la talla 41 resta el par que sale para la misma línea

#### Scenario: Par que no fue despachado
- **WHEN** se intenta devolver un par que está en percha
- **THEN** el sistema lo rechaza sin mover stock

### Requirement: Conteo cíclico por percha
El bodeguero o administrador SHALL contar una percha escaneando sus pares, con un solo conteo abierto por percha. El conteo SHALL mostrar los pares que faltan, los de otra ubicación y los pares sin QR. Solo el Administrador SHALL aplicar las diferencias: los faltantes pasan a perdidos, los de otra ubicación se trasladan y los perdidos vuelven a sumar. Lo que no se puede aplicar SHALL quedar informado.

#### Scenario: Diferencias aplicadas
- **GIVEN** un conteo de `P-A01` donde falta un par registrado y aparece uno registrado en `P-B02`
- **WHEN** el Administrador aplica el conteo
- **THEN** el faltante queda perdido, el otro se traslada a `P-A01` y el kardex registra ambos movimientos

#### Scenario: Lectura repetida
- **WHEN** se escanea dos veces el mismo QR en un conteo
- **THEN** se cuenta una sola vez

### Requirement: Ajuste con código de motivo
El ajuste de stock por cantidad SHALL solo descontar pares sin QR de una percha, y nunca más de los que hay. SHALL exigir un código de motivo: diferencia de conteo, deterioro, error de registro, muestra u otro. Además SHALL exigir una nota de al menos 8 caracteres, o 15 si el motivo es «otro». El kardex SHALL mostrar el código junto a la nota. El dashboard SHALL ofrecerlo como «Dar de baja pares sin QR», solo al Administrador y solo si el almacén tiene pares así.

#### Scenario: Ajuste sin motivo
- **WHEN** el Administrador registra un ajuste sin elegir el motivo
- **THEN** el sistema lo rechaza sin mover stock

#### Scenario: Ajuste por diferencia de conteo
- **GIVEN** una percha con 2 pares sin QR
- **WHEN** el Administrador da de baja 1 con el motivo «diferencia de conteo»
- **THEN** el kardex muestra el movimiento de -1 con ese motivo y su nota

#### Scenario: Cantidad que suma
- **WHEN** se pide un ajuste de +1 par
- **THEN** el sistema lo rechaza sin mover stock e indica registrar un ingreso

#### Scenario: Almacén con todos sus pares con QR
- **WHEN** el Administrador abre «Ingreso del taller»
- **THEN** no ve la baja de pares sin QR y tiene un enlace a «Control de pares»

### Requirement: Notas del kardex protegidas
Una nota del kardex SHALL completarse una sola vez, en la misma operación que crea su movimiento. Después SHALL NOT modificarse ni borrarse.

#### Scenario: Cambio posterior de una nota
- **WHEN** se intenta cambiar o borrar la nota de un ajuste ya registrado
- **THEN** la base de datos lo rechaza

### Requirement: Lector USB en las pantallas de bodega
Cada lector con cámara de bodega SHALL ofrecer también un campo para el lector USB o el teclado, cuyo Enter usa el código leído sin enviar el formulario de la pantalla. Las pantallas que ya tienen su propio campo de lectura SHALL conservarlo.

#### Scenario: Trasladar con lector USB
- **WHEN** el bodeguero lee con el lector USB la etiqueta de una caja en «Trasladar entre perchas»
- **THEN** la variante queda elegida como si la hubiera leído con la cámara

### Requirement: Perchas con niveles y columnas
Cada percha SHALL tener de 1 a 20 niveles y, por nivel, de 0 a 30 columnas. La percha SHALL tener un solo QR; el nivel y la columna SHALL elegirse en pantalla. El Administrador SHALL poder cambiar la forma de una percha, y el sistema SHALL rechazar el cambio si deja sin lugar pares en percha o alistados.

#### Scenario: Percha con columnas distintas por nivel
- **WHEN** el Administrador crea la percha P-01 con 3 niveles y columnas 4, 4 y 2
- **THEN** la percha ofrece las posiciones N1-C1 a N2-C4 y N3-C1 a N3-C2

#### Scenario: Quitar un nivel con cajas
- **GIVEN** 2 pares en percha en N3-C2 de P-01
- **WHEN** el Administrador cambia P-01 a 2 niveles
- **THEN** el sistema rechaza el cambio y dice cuántos pares y en qué posiciones están

### Requirement: Posición del par en la percha
Al ubicar un par SHALL escanearse la percha, elegirse el nivel y la columna que la forma pide y escanearse la caja. El par SHALL guardar su posición. Ubicar en la misma percha con otra posición SHALL registrarse en el historial sin mover stock. Un par que cambia de percha sin posición, o sale de la percha, SHALL quedar sin posición.

#### Scenario: Ubicar en una posición
- **WHEN** el bodeguero escanea P-01, elige el nivel 2 y la columna 3 y escanea la caja
- **THEN** el par queda en P-01 N2-C3 y su historial lo registra

#### Scenario: Posición incompleta
- **WHEN** el bodeguero ubica una caja en P-01 sin elegir la columna de un nivel que tiene columnas
- **THEN** el sistema rechaza la ubicación sin mover el par

### Requirement: Alistamiento por posición
Las líneas por alistar SHALL ordenarse por percha, nivel y columna, y cada línea SHALL mostrar las posiciones de sus pares.

#### Scenario: Recorrido de la bodega
- **GIVEN** un pedido con pares en P-02 N1 y P-01 N3-C1
- **WHEN** el bodeguero abre el alistamiento
- **THEN** ve primero la línea de P-01 N3-C1 y luego la de P-02 N1

### Requirement: Pares por reubicar tras una cancelación
Al cancelar un pedido, cada par alistado SHALL volver a su percha en estado en percha, seguir vendible y quedar «por reubicar» hasta que se ubique otra vez. El alistamiento SHALL avisar cuando una línea tiene pares por reubicar.

#### Scenario: Cancelación de un pedido alistado
- **WHEN** se cancela un pedido con un par alistado
- **THEN** el par aparece en «Cajas por reubicar» con el código del pedido

#### Scenario: Reubicación
- **GIVEN** un par por reubicar
- **WHEN** el bodeguero lo ubica escaneando la percha y la posición
- **THEN** el par sale de «Cajas por reubicar»

### Requirement: Devolución con su pedido
El detalle de un par SHALL mostrar su posición, si está por reubicar, la fecha del pedido y la fecha de despacho. La devolución a una percha SHALL pedir la posición que la forma de la percha exige.

#### Scenario: Consulta de un par devuelto
- **WHEN** el bodeguero escanea el QR de un par despachado
- **THEN** ve el pedido, su fecha y la fecha de despacho

### Requirement: Conteo de percha en tres grupos
El conteo SHALL poder empezar escaneando el QR de la percha. El resultado SHALL separar Faltantes, Mal ubicados y Sobrantes o inconsistentes. Los pares mal ubicados SHALL poder traerse a la percha contada en un clic, cada uno o todos.

#### Scenario: Par de otra percha leído en el conteo
- **GIVEN** un par registrado en P-02 leído durante el conteo de P-01
- **WHEN** el bodeguero pulsa «Traer a P-01»
- **THEN** el par queda en P-01 y sale del grupo Mal ubicados

### Requirement: Baja de pares con código de motivo
La baja de un par SHALL exigir un código de motivo (robo, daño o deterioro, pérdida u otro) además de la nota. Solo el Administrador SHALL dar de baja. El kardex SHALL guardar el código.

#### Scenario: Baja sin motivo
- **WHEN** el Administrador intenta dar de baja un par sin elegir el motivo
- **THEN** el sistema la rechaza sin cambiar el par

### Requirement: Mapa de perchas
El dashboard SHALL dibujar cada percha por niveles y columnas con la cantidad de cajas de cada posición, las alistadas y las por reubicar. Al elegir una posición SHALL filtrar una tabla de pares, que también SHALL filtrarse por percha, nivel (incluido «sin posición»), columna, estado y texto.

#### Scenario: Ver una posición
- **WHEN** el bodeguero pulsa N2-C3 de P-01 en el mapa
- **THEN** la tabla muestra solo los pares de esa posición

### Requirement: Percha elegida de una lista con buscador
Donde Bodega pide una percha (ubicar cajas, conteo y devolver un par a percha), el almacenista SHALL poder elegirla leyendo el QR de su etiqueta, escribiendo su código o buscándola en una lista desplegable por código o descripción. Las tres formas SHALL llevar a la misma percha.

#### Scenario: Buscar la percha por su descripción
- **GIVEN** la percha P-205 con la descripción «Pasillo 2»
- **WHEN** el almacenista escribe «pasillo» en la lista de perchas de «Ubicar cajas escaneando» y la elige
- **THEN** la percha P-205 queda elegida y la pantalla pide el nivel y la columna

### Requirement: Lectura de caja y percha con pistola 1D
Donde Bodega lee una caja (ubicar, trasladar, contar, alistar, Control de pares y reetiquetado), SHALL aceptar su QR o su código de barras `SBC`; las dos lecturas de una misma caja SHALL contar como una. Donde lee una percha, SHALL aceptar su QR, su código visible o su código de barras `SBP`, que la etiqueta de percha SHALL imprimir. Un código de barras con el SKU leído donde hace falta la caja SHALL rechazarse con un mensaje que pida el QR de esa etiqueta.

#### Scenario: Ubicar con una pistola 1D
- **GIVEN** una percha con su etiqueta y una caja con su etiqueta impresa desde ECOMM-207
- **WHEN** el bodeguero lee el código de barras de la percha, elige la posición y lee el código de barras de la caja
- **THEN** la caja queda ubicada en esa posición, igual que con su QR

#### Scenario: Etiqueta anterior con el SKU
- **WHEN** el bodeguero lee en «Ubicar cajas» el código de barras con el SKU de una etiqueta anterior
- **THEN** no se ubica nada y el mensaje pide leer el QR de esa etiqueta

### Requirement: Recepción y perchas por pestañas
«Recepción y perchas» SHALL separar en pestañas «Perchas y ubicaciones», «Ingreso del taller», «Ingresos con QR» y «Trasladar entre perchas». «Ubicar cajas escaneando» y «Existencias ubicadas» SHALL abrirse como modales desde «Perchas y ubicaciones». Cambiar de pestaña SHALL conservar lo escrito en las demás. Dejar una pestaña o cerrar un modal SHALL apagar su cámara.

#### Scenario: Cambio de pestaña con un formulario a medias
- **GIVEN** un almacenista que escribió la referencia de un ingreso
- **WHEN** abre «Ingresos con QR» y vuelve a «Ingreso del taller»
- **THEN** encuentra la referencia que había escrito

#### Scenario: Pestaña sin datos
- **GIVEN** un almacén sin ingresos con QR
- **WHEN** el almacenista abre «Ingresos con QR»
- **THEN** lee dónde registrar el primero

#### Scenario: Enlace anterior a una pestaña que ahora es modal
- **WHEN** el almacenista abre un enlace guardado a «Ubicar cajas escaneando»
- **THEN** ve «Perchas y ubicaciones» con ese modal abierto

### Requirement: Diseño visual de una percha
El formulario de una percha SHALL pedir a la izquierda el código, la descripción, los niveles y un máximo de columnas para todos los niveles, y SHALL dibujar a la derecha el diagrama que resulta, con el nivel 1 abajo. El código SHALL formarse como `P-`, la letra de la fila y el número en la fila, con el siguiente libre propuesto. En el diagrama cada nivel SHALL poder tener menos columnas que el máximo. Después de guardar, un modal SHALL preguntar si se agrega otra percha.

#### Scenario: Diagrama generado
- **GIVEN** un almacén con la percha `P-A01`
- **WHEN** el administrador abre el formulario y elige 5 niveles y 4 columnas
- **THEN** el código propuesto es `P-A02` y el diagrama muestra 5 niveles de 4 cuadros

#### Scenario: Agregar otra percha
- **WHEN** el administrador guarda la percha `P-B01` y elige «Agregar otra»
- **THEN** el formulario queda listo con `P-B02` y la misma forma

#### Scenario: Código repetido
- **WHEN** el administrador elige un código que ya existe
- **THEN** ve que esa percha ya existe y no puede guardar

### Requirement: Perchas en diagramas con su detalle
Las perchas del almacén SHALL mostrarse arriba del formulario como diagramas en una fila con desplazamiento horizontal. Cada columna, o el nivel completo si no tiene columnas, SHALL llevar un cuadro de borde entrecortado con las cajas que tiene. Pulsar una percha SHALL abrir un modal con sus características y los productos que tiene, con la posición y la cantidad de cada uno. La consulta SHALL limitarse a las perchas del canal.

#### Scenario: Detalle de una percha
- **GIVEN** la percha `P-A01` con 12 cajas en nivel 1 columna 2 y 2 en nivel 4 columna 2
- **WHEN** el almacenista pulsa su diagrama
- **THEN** ve 14 cajas con QR, su forma y sus productos con la posición
- **AND** al pulsar el cuadro del nivel 4 columna 2 ve solo los productos de ese lugar

#### Scenario: Lugar con cajas
- **WHEN** el administrador quita del diagrama un nivel que tiene cajas y guarda
- **THEN** el cambio se rechaza e indica cuántos pares hay y en qué posición

### Requirement: Ubicar cajas desde el detalle de la percha
Al elegir un cuadro en el diagrama de una percha activa, el personal del almacén SHALL poder leer cajas para ese nivel y esa columna con lector, teclado o cámara. Cada caja SHALL conservar el cuadro elegido al momento de leerla y quedar en él al guardar. Cambiar de cuadro SHALL cambiar el destino de las siguientes cajas y cerrar la cámara. Una percha inactiva SHALL indicar que no recibe cajas.

#### Scenario: Cajas seguidas en un lugar
- **GIVEN** el detalle de `P-A01` con el cuadro del nivel 3, columna 1 elegido
- **WHEN** el almacenista lee tres cajas de recepción seguidas y guarda
- **THEN** las tres quedan en el nivel 3, columna 1 y el cuadro muestra tres cajas más

#### Scenario: Cambio de cuadro
- **WHEN** el almacenista elige el nivel 2, columna 3, lee una caja que estaba en el nivel 3, columna 1 y guarda
- **THEN** la caja pasa al nivel 2, columna 3 de la misma percha

#### Scenario: Cambio de cuadro con la cámara abierta
- **GIVEN** la cámara abierta frente a la última caja leída
- **WHEN** el almacenista elige otro cuadro
- **THEN** la cámara se cierra y la caja conserva el lugar con el que se leyó

#### Scenario: Código que no es de una caja
- **WHEN** el almacenista lee un código que no identifica una caja
- **THEN** ve qué código falló y por qué, y puede leer la siguiente

#### Scenario: Pistola con el foco en un cuadro
- **GIVEN** un cuadro recién elegido con el teclado o el ratón
- **WHEN** el almacenista lee una caja con la pistola sin pulsar antes el campo
- **THEN** la caja entra en la lista con ese cuadro como destino

### Requirement: Pares sin percha
«Perchas y ubicaciones» SHALL listar por orden de ingreso los pares que entraron al almacén y no tienen percha. Cada orden SHALL mostrar su número o nombre, sus productos, sus pares, su fecha y su estado, y SHALL desplegar sus variantes con foto, talla, color, capellada, suela y SKU. El personal SHALL poder buscarlas y generar las etiquetas de una o de varias. Las demás pestañas SHALL avisar cuántos pares hay.

#### Scenario: Stock inicial de un producto nuevo
- **GIVEN** un producto con 8 pares de stock inicial cargados en «Gestionar variantes»
- **WHEN** el almacenista abre «Recepción y perchas»
- **THEN** ve una orden con esos 8 pares sin percha y, al desplegarla, sus variantes

#### Scenario: Todo ubicado
- **WHEN** el almacenista ubica la última caja que faltaba
- **THEN** el aviso desaparece

### Requirement: Rechazar pares sin percha
El Administrador del almacén SHALL poder rechazar los pares sin percha de los ingresos elegidos, con un motivo y una nota. Los pares rechazados SHALL dejar de contar como stock, sus etiquetas SHALL dejar de servir y el kardex SHALL registrar la baja. Los pares del mismo ingreso que ya tienen percha y los reservados no SHALL cambiar. El Bodeguero no SHALL poder rechazar.

#### Scenario: Ingreso cargado dos veces
- **GIVEN** un ingreso de 3 pares con uno ya en una percha
- **WHEN** el Administrador lo rechaza por error de registro
- **THEN** se anulan 2 pares, el kardex muestra la baja con su motivo y la caja ubicada sigue a la venta

#### Scenario: Lectura de una caja rechazada
- **WHEN** el almacenista escanea la etiqueta de un par rechazado
- **THEN** el sistema no la ubica y dice por qué

### Requirement: Unir ingresos
El personal del almacén SHALL poder unificar varias órdenes con pares sin percha en una sola con nombre, sin cambiar su stock ni sus QR. «Ingresos con QR» SHALL mostrarla como una fila con sus variantes dentro. El stock anterior sin QR SHALL poder pasar a una orden, solo por el Administrador, y recibir un QR por par. Repetir la misma solicitud no SHALL emitir más QR.

#### Scenario: Tres ingresos en uno
- **GIVEN** tres órdenes de 3, 2 y 3 pares
- **WHEN** el almacenista las unifica como «Remisión 8»
- **THEN** ve «Remisión 8» con 8 pares y las etiquetas ya impresas siguen sirviendo

#### Scenario: Una sola orden elegida
- **WHEN** el almacenista elige variantes de una única orden
- **THEN** «Unificar órdenes» no se puede pulsar

### Requirement: Ficha del producto al escanear
Cada caja leída SHALL mostrar el lugar al que irá y la foto, el nombre, la talla, el color, la capellada y la suela del producto, en un aviso en la esquina superior derecha y bajo el lector. Bajo el lector SHALL quedar solo la última lectura, que se quita sola o con la siguiente. Una lectura rechazada SHALL avisar el código y la razón.

#### Scenario: Caja ubicada
- **WHEN** el almacenista lee una caja con el nivel 3, columna 1 de `P-A01` elegido
- **THEN** ve la ficha del producto y que está lista para guardar en ese lugar

#### Scenario: Varias lecturas seguidas
- **WHEN** el almacenista lee cuatro cajas
- **THEN** bajo el lector ve solo la cuarta

### Requirement: Detalle de la percha en dos columnas
En pantallas anchas, el detalle de una percha SHALL mostrar a la izquierda sus datos y debajo el escaneo, y a la derecha el diagrama con los productos. El encabezado y el pie del modal SHALL quedar fijos; solo el contenido SHALL desplazarse. El pie SHALL mostrar las cajas por guardar y sus acciones. La tabla de productos SHALL mostrar las características de cada variante, y la posición solo cuando se ve toda la percha.

#### Scenario: Cuadro elegido
- **WHEN** el almacenista elige el nivel 3, columna 1
- **THEN** la tabla muestra los productos de ese cuadro, sin la columna «Posición»

#### Scenario: Contenido largo
- **WHEN** el almacenista desplaza el contenido hasta el final
- **THEN** el título de la percha y el botón de guardar siguen a la vista

### Requirement: Guardado confirmado de las cajas leídas
Leer una caja para ubicarla SHALL NOT cambiar su ubicación hasta que el almacenista guarde. El modal SHALL mostrar cuántas cajas faltan por guardar y en qué lugares, y SHALL dejar ver la lista y quitar cajas de ella. Una caja que no se pudo guardar SHALL seguir en la lista con su motivo.

#### Scenario: Guardar varias cajas
- **GIVEN** cinco cajas leídas para `P-A01`
- **WHEN** el almacenista pulsa «Guardar 5 cajas»
- **THEN** las cinco quedan en su nivel y columna, y la lista se vacía

#### Scenario: Misma caja leída dos veces
- **WHEN** el almacenista lee otra vez una caja de la lista con otro cuadro elegido
- **THEN** la lista conserva una sola entrada, con el lugar nuevo

#### Scenario: Una caja falla
- **GIVEN** tres cajas leídas, una de las cuales se alistó después para un pedido
- **WHEN** el almacenista guarda
- **THEN** dos quedan guardadas y la otra sigue en la lista con el motivo

### Requirement: Salir con cajas sin guardar
Al cerrar el modal de ubicación, seguir un enlace o volver atrás con cajas sin guardar, el dashboard SHALL preguntar si se guardan, se descartan o se sigue ubicando. Cerrar la pestaña del navegador SHALL pedir confirmación.

#### Scenario: Cerrar sin guardar
- **GIVEN** dos cajas leídas sin guardar
- **WHEN** el almacenista cierra el modal y elige «Salir sin guardar»
- **THEN** el modal se cierra y las dos cajas siguen donde estaban

### Requirement: Filtros de los productos de la percha
La tabla de productos de una percha SHALL poder filtrarse por producto, número, color, capellada, suela, nivel y estado, y SHALL indicar cuántas cajas se muestran del total. El color SHALL mostrar su muestra. El número SHALL elegirse por los rangos de talla del taller que tengan alguna caja.

#### Scenario: Filtrar por color y número
- **GIVEN** una percha con 24 cajas, 3 de ellas negras del rango «Adulto»
- **WHEN** el almacenista elige «Negro» y «Adulto»
- **THEN** la tabla muestra esas 3 cajas y dice «Se muestran 3 de 24 cajas»

### Requirement: Opciones de los filtros de la percha
En los filtros de la percha, el producto SHALL elegirse de un buscador con los productos del lugar. Número, color, capellada y suela SHALL ofrecer solo los valores del producto elegido, o de todo el lugar sin producto, y SHALL admitir varios valores. Cambiar de producto o de cuadro SHALL vaciar los filtros que dependían de él.

#### Scenario: Opciones del producto elegido
- **GIVEN** un lugar con SAMBA en rojo y azul, y CUMBIA en negro y blanco
- **WHEN** el almacenista elige SAMBA en el buscador
- **THEN** el filtro de color ofrece solo «Azul» y «Rojo», cada uno con su muestra

#### Scenario: Varios colores
- **WHEN** el almacenista marca «Rojo» y «Negro»
- **THEN** la tabla muestra las cajas de los dos colores

### Requirement: Variante elegida desde el producto
Al dar de baja pares sin QR, el Administrador SHALL elegir la percha y después la variante. Cada paso SHALL ofrecer solo lo que tiene pares sin QR, con su cantidad.

#### Scenario: Producto con una sola suela
- **GIVEN** una percha con pares sin QR de una única variante
- **WHEN** el Administrador elige la percha
- **THEN** la lista de variantes tiene solo esa, con cuántos pares sin QR hay

#### Scenario: Cambio de color
- **GIVEN** una variante elegida
- **WHEN** el Administrador cambia de percha
- **THEN** debe elegir otra variante

### Requirement: Pasos después del ingreso
Después de registrar un ingreso, el dashboard SHALL mostrar que sus pares no se venden todavía y los dos pasos que faltan: generar las etiquetas y ubicar las cajas desde su orden. «Ubicar en perchas» SHALL ofrecerse solo en las órdenes etiquetadas y SHALL abrir el lector, donde se elige la percha.

#### Scenario: Ubicar después de imprimir
- **GIVEN** una orden con sus etiquetas generadas
- **WHEN** el almacenista pulsa «Ubicar en perchas» en esa orden
- **THEN** el lector se abre y pide la percha

#### Scenario: Orden sin etiquetas
- **GIVEN** una orden por etiquetar
- **WHEN** el almacenista la revisa
- **THEN** ve «Generar etiquetas» y no «Ubicar en perchas»

### Requirement: Aviso de ingreso repetido
Antes de registrar un ingreso que repite la variante y la cantidad de otro de las últimas 24 horas, el dashboard SHALL mostrar ese ingreso y pedir confirmación, desde Bodega y desde «Gestionar variantes». Un ingreso rechazado entero SHALL NOT contar.

#### Scenario: Misma entrega en las dos pantallas
- **GIVEN** 3 pares de una variante registrados en «Gestionar variantes» hace una hora
- **WHEN** el bodeguero registra 3 pares de la misma variante en Bodega
- **THEN** ve el ingreso anterior y decide si lo registra de todos modos

### Requirement: Cuadros al día mientras se escanea
Mientras haya cajas leídas sin guardar, el diagrama de la percha SHALL sumarlas en el cuadro de su destino y restarlas del cuadro de donde salen, con una marca que diga cuántas faltan por guardar. El nombre accesible del cuadro SHALL incluir esa cantidad. Guardar SHALL quitar la marca sin que el total del cuadro cambie.

#### Scenario: Dos cajas leídas
- **GIVEN** el nivel 2, columna 1 de `P-A01` elegido, sin cajas
- **WHEN** el almacenista lee dos cajas de recepción
- **THEN** el cuadro muestra 2 con la marca «+2» antes de guardar

#### Scenario: Caja que cambia de cuadro
- **WHEN** el almacenista lee otra vez una de esas cajas con la columna 2 elegida
- **THEN** la columna 1 muestra 1 y la columna 2 suma 1

### Requirement: Ingreso del taller en una tabla
«Ingreso del taller» SHALL mostrar las variantes del producto elegido en la tabla de «Gestionar variantes», con una fila por combinación de color, capellada y suela, una columna por talla, filtros y columnas fijas. Todas las cantidades escritas SHALL registrarse juntas. Leer la etiqueta de una caja SHALL llevar a su celda.

#### Scenario: Entrega con varias tallas
- **WHEN** el bodeguero escribe 3 pares en la talla 21 y 2 en la 26 y registra el ingreso
- **THEN** los 5 pares quedan en recepción y un solo enlace imprime sus etiquetas

#### Scenario: Cantidad no válida
- **WHEN** una celda tiene un texto que no es un número entero de 0 a 999
- **THEN** no se registra ningún ingreso y la celda queda marcada

#### Scenario: Filtros con cantidades escritas
- **GIVEN** pares escritos en una fila que un filtro oculta
- **WHEN** el bodeguero mira el resumen
- **THEN** el total los incluye y la tabla dice cuántos pares están ocultos

### Requirement: Tallas sin ingreso previo
«Ingreso del taller» SHALL mostrar solo combinaciones y tallas que ya tuvieron un ingreso en el almacén. Una talla sin ingreso en su combinación SHALL NOT aceptar cantidades, y la página SHALL indicar que su primer ingreso se registra en «Gestionar variantes».

#### Scenario: Tallas definidas que nunca entraron
- **GIVEN** un producto con 675 variantes en la ficha, de las que 13 tuvieron un ingreso vigente
- **WHEN** el bodeguero lo elige
- **THEN** la tabla tiene celdas para esas 13 y dice que 662 variantes de la ficha no aparecen

#### Scenario: Producto sin ingresos
- **WHEN** el bodeguero elige un producto que nunca entró al almacén
- **THEN** no hay tabla y ve dónde registrar el primer ingreso

### Requirement: Productos del lugar durante la lectura
Al pulsar un cuadro de la percha, la tabla SHALL mostrar sus productos aunque haya cajas leídas sin guardar. Las cajas leídas SHALL ir en la pestaña «Por guardar» y las demás en «Ya guardadas», cada una con su cuenta. Leer una caja SHALL abrir «Por guardar», y terminar de guardar SHALL abrir «Ya guardadas» con lo recién guardado primero y marcado.

#### Scenario: Cajas leídas y guardadas
- **GIVEN** el nivel 3, columna 1 con 13 cajas guardadas y 1 leída
- **WHEN** el almacenista pulsa ese cuadro
- **THEN** ve las pestañas «Por guardar (1)» con el producto leído y «Ya guardadas (13)» con los demás

#### Scenario: Guardar
- **WHEN** el almacenista guarda las cajas leídas
- **THEN** se abre «Ya guardadas» con esas cajas primero y la marca «Recién guardada», sin esperar otra consulta

### Requirement: Columnas y cuadro elegido durante la lectura
Durante la lectura, la tabla de productos del lugar SHALL tener las columnas Producto, Color, Capellada, Suela, Número, Posición y Cajas. Un producto guardado con cajas que saldrán SHALL decir cuántas. Pulsar el cuadro ya elegido SHALL conservarlo y devolver la pistola a su campo; «Ver toda la percha» SHALL soltarlo.

#### Scenario: Caja que viene de otro lugar
- **GIVEN** una caja del nivel 1, columna 2 leída para el nivel 3, columna 1
- **WHEN** el almacenista pulsa el nivel 1, columna 2
- **THEN** el producto de esa caja dice «1 sale al guardar»

### Requirement: Orden de ingreso
Todas las variantes guardadas juntas en «Gestionar variantes» o en el ingreso del taller SHALL formar una orden de ingreso con número propio. Reintentar un guardado que se cortó SHALL seguir en la misma orden. El número no SHALL cambiar al ubicar o rechazar una parte.

#### Scenario: Dos guardados seguidos
- **WHEN** el almacenista guarda 4 pares de 3 variantes y después 1 par más
- **THEN** ve dos órdenes, una de 4 pares y otra de 1

#### Scenario: Abrir la orden recién creada
- **WHEN** el almacenista pulsa «Ir a Recepción y perchas» después de guardar
- **THEN** la página abre esa orden desplegada y elegida

### Requirement: Estado Etiquetado
Una orden SHALL estar «Por etiquetar» mientras algún par sin percha no tenga su etiqueta impresa, con cuántos faltan, y «Etiquetado» cuando todos la tienen. Una etiqueta cuenta como impresa cuando se descarga o se imprime su PDF, no al abrir la vista previa. «Generar etiquetas» SHALL llevar solo las cajas que faltan.

#### Scenario: Etiquetas generadas
- **GIVEN** una orden «Por etiquetar» con 4 pares
- **WHEN** el almacenista descarga el PDF de sus etiquetas y vuelve a la orden
- **THEN** la orden dice «Etiquetado» y ofrece ubicarla, sin «Reimprimir»

#### Scenario: Orden unificada a medio etiquetar
- **GIVEN** una orden etiquetada de 4 pares y otra por etiquetar de 5
- **WHEN** el almacenista las unifica y pulsa «Generar etiquetas»
- **THEN** la orden nueva dice «Por etiquetar: faltan 5 de 9» y Etiquetas recibe esos 5 pares

### Requirement: Reimpresión desde los ingresos
«Ingresos con QR» SHALL listar las órdenes de la más reciente a la más antigua y SHALL poder mostrar las anteriores hasta la primera. Cada orden SHALL ofrecer imprimir las cajas cuya etiqueta nunca se imprimió. «Reimprimir» SHALL aparecer solo al Administrador.

#### Scenario: Etiqueta de una orden antigua
- **GIVEN** un almacén con más de 30 órdenes
- **WHEN** el Administrador pulsa «Mostrar órdenes anteriores»
- **THEN** ve las siguientes y puede reimprimir sus etiquetas

#### Scenario: Bodeguero con una orden impresa
- **WHEN** el bodeguero revisa una orden con todas sus etiquetas impresas
- **THEN** ve «Impresas» y ningún enlace para imprimir

### Requirement: Ubicar solo con una percha activa
Recepción y perchas SHALL NOT abrir el modal de ubicar mientras el almacén no tenga una percha activa, ni desde «Ubicar cajas escaneando», ni desde «Ubicar en perchas», ni desde un enlace guardado. SHALL explicar que hace falta una percha activa. Quien puede crear perchas SHALL llegar al formulario de la primera percha; quien no puede SHALL leer que debe pedirla a un administrador del almacén. El ingreso del taller SHALL seguir dejando los pares en recepción.

#### Scenario: Almacén sin perchas
- **GIVEN** un administrador de un almacén sin perchas
- **WHEN** pulsa «Ubicar cajas escaneando»
- **THEN** el modal no se abre, un mensaje explica que falta una percha activa y el foco queda en el formulario «Crea tu primera percha»

#### Scenario: Bodeguero sin permiso para crear perchas
- **GIVEN** un bodeguero de un almacén con todas sus perchas inactivas
- **WHEN** pulsa «Ubicar cajas escaneando»
- **THEN** el modal no se abre y el mensaje le pide solicitar una percha a un administrador del almacén

#### Scenario: Enlace guardado al modal de ubicar
- **WHEN** alguien abre `?pestana=ubicar` en un almacén sin perchas activas
- **THEN** ve «Perchas y ubicaciones» sin el modal y el aviso de que falta una percha activa

#### Scenario: Primera percha creada
- **GIVEN** un almacén sin perchas activas
- **WHEN** el administrador guarda su primera percha y pulsa «Ubicar cajas escaneando»
- **THEN** el aviso desaparece y se abre el modal de ubicar

### Requirement: Dar QR a varias filas de «Pares sin QR»
El dashboard SHALL permitir elegir varias filas de «Pares sin QR», o todas las del filtro, cuando tienen pares sin QR, y darles QR en una acción. Cada fila SHALL crear su orden con su propia clave, para que reintentar no cree pares dos veces. Las filas que fallen SHALL seguir elegidas. Las etiquetas de las órdenes creadas SHALL imprimirse juntas: un PDF por producto con todas sus órdenes.

#### Scenario: Tres filas de dos productos
- **GIVEN** tres filas con pares sin QR, dos de un mismo producto
- **WHEN** el bodeguero las elige y pulsa «Dar QR a 3 filas»
- **THEN** se crean tres órdenes y «Imprimir etiquetas» ofrece dos PDF: uno con las dos órdenes del mismo producto y otro con la tercera

#### Scenario: Fila con QR de más
- **GIVEN** una fila con más QR que existencias
- **THEN** no tiene casilla ni «Dar QR» y sigue pidiendo revisar el conteo de la percha

#### Scenario: Una fila falla
- **WHEN** una de las filas elegidas es rechazada por el servidor
- **THEN** las demás quedan con QR, el aviso dice cuál falló y por qué, y esa fila sigue elegida para reintentar

### Requirement: Filtros y páginas de «Pares sin QR»
La tabla «Pares sin QR» SHALL filtrar por texto (SKU, producto, atributos o percha), por percha y por estado (pares sin QR o QR de más). SHALL mostrar 10, 25, 50 o 100 filas por página, recordadas en el navegador, con primera, anterior, siguiente y última página.

#### Scenario: Filtro por percha
- **GIVEN** filas de `P-A01` y `P-A02`
- **WHEN** el bodeguero elige la percha `P-A02`
- **THEN** solo ve las filas de `P-A02` y la tabla vuelve a la primera página

#### Scenario: Elegidas fuera del filtro
- **GIVEN** dos filas elegidas de `P-A01`
- **WHEN** el filtro muestra solo `P-A02`
- **THEN** el resumen dice que hay dos filas elegidas fuera del filtro

### Requirement: Contacto con el comprador en la revisión de pagos
Cada tarjeta de «Revisión de pagos» SHALL llevar un chip de WhatsApp y uno de correo que abran un mensaje al comprador con el taller, el código, el total y el problema del pago. Sin un celular de Ecuador válido no SHALL mostrarse el de WhatsApp; sin correo, el de correo.

#### Scenario: Importe distinto
- **GIVEN** un comprobante de $20,00 para un pedido de $27,60
- **WHEN** el despachador pulsa «WhatsApp» en su tarjeta
- **THEN** se abre el chat del comprador con un mensaje que nombra el pedido y los dos importes

### Requirement: Motivo del rechazo en una lista
Al rechazar un comprobante, el motivo SHALL elegirse de una lista. Solo con «Otro» SHALL aparecer el campo para escribirlo, de 5 a 500 caracteres. Sin un motivo, no SHALL poder confirmarse. El comprador SHALL recibir el motivo elegido o escrito.

#### Scenario: Motivo de la lista
- **WHEN** el despachador elige «Rechazar y retener reserva» y el motivo «El comprobante no se lee bien o está incompleto»
- **THEN** puede confirmar sin escribir nada y el comprador recibe ese motivo

#### Scenario: Otro motivo
- **WHEN** elige «Otro»
- **THEN** aparece el campo y puede confirmar cuando escribe al menos 5 caracteres
