## MODIFIED Requirements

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
