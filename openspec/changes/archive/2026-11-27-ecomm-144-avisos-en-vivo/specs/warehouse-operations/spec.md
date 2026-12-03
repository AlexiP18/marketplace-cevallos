## MODIFIED Requirements

### Requirement: Aviso de comprobantes por revisar
Cada compra nueva, comprobante enviado y pago confirmado SHALL crear un aviso para el almacén en Notificaciones, con enlace al pedido. El dashboard SHALL consultar los avisos cada pocos segundos y abrir un modal con cada aviso nuevo, también si ya estaba abierto. La campana, Notificaciones y Pagos y despacho SHALL actualizarse sin recargar. La revisión SHALL listar los comprobantes en pestañas, con una vista previa.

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
