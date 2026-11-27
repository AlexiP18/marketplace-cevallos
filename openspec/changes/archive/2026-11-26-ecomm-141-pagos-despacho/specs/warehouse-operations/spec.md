## MODIFIED Requirements

### Requirement: Aviso de comprobantes por revisar
Cuando un cliente envía el comprobante de la parte de un taller, el dashboard de ese almacén SHALL avisarlo en la campana y, al iniciar sesión, en un modal, a quienes validan pagos. La revisión SHALL listar los comprobantes a la izquierda, en pestañas «Por revisar» (en orden de llegada), «Revisado» y «Cancelado», y mostrar a la derecha el seleccionado (por defecto el primero) con el cliente, sus datos y su imagen.

#### Scenario: Comprobante recibido
- **GIVEN** un pedido del taller pendiente de pago
- **WHEN** el cliente envía su comprobante
- **THEN** en menos de un minuto el administrador o despachador del taller ve en la campana «1 comprobante de pago por revisar», con un botón que abre Pagos y despacho

#### Scenario: Inicio de sesión con pagos por revisar
- **GIVEN** dos comprobantes por revisar
- **WHEN** el administrador del almacén inicia sesión
- **THEN** un modal le avisa «Tienes 2 pagos por revisar» y lo lleva a Pagos y despacho; no vuelve a aparecer en esa sesión

#### Scenario: Encontrar el pedido
- **WHEN** el despachador abre Pagos y despacho, o el enlace del correo
- **THEN** el comprobante que llegó primero aparece arriba en «Por revisar», con su imagen en la vista previa; desde el correo queda seleccionado

#### Scenario: Otro taller o comprobante resuelto
- **WHEN** el comprobante es de otro almacén, o ya fue aprobado o rechazado
- **THEN** no cuenta en la alerta

### Requirement: Despacho y nota de entrega RF-09
El despacho SHALL ser una sección aparte con transportista (de la lista del almacén), guía, costo, peso y valor del paquete, y guías de remisión y factura electrónica adjuntas, que SHALL poder enviarse al comprador. El servidor SHALL exigir pago confirmado y todos los pares escaneados antes de crear el fulfillment. El dashboard SHALL generar una nota PDF con cliente, dirección, pedido, pares, importes, transportista, guía y firma de recepción.

#### Scenario: Despacho incompleto
- **GIVEN** un pedido pagado con pares sin validar
- **WHEN** se intenta confirmar el despacho
- **THEN** se rechaza la operación sin crear un fulfillment

#### Scenario: Nota de entrega de un pedido despachado
- **GIVEN** un pedido en Shipped con transportista y guía
- **WHEN** el despachador descarga la nota de entrega
- **THEN** el PDF muestra el cliente, la dirección, el pedido, la tabla de pares con el total, el transportista, la guía y las líneas «Entregado por» y «Recibí conforme (nombre y cédula)»

#### Scenario: Documentos al cliente
- **GIVEN** un pedido pagado con su guía de remisión y la factura en XML adjuntas
- **WHEN** el despachador confirma el despacho con «Enviar al cliente»
- **THEN** el comprador recibe un correo con los dos documentos adjuntos, y la ficha registra cuándo se envió
