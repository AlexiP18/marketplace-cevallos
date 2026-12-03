# transactional-emails Specification

## Purpose
Correos transaccionales de CalzArte (cuenta, compra, pago, envío, cancelación y avisos al taller): contenido, plantillas con la marca de la tienda, destinatarios sin duplicados por taller y entrega por SMTP o en archivos.

## Requirements

### Requirement: Correos de cuenta
El servidor SHALL enviar, en español y con el diseño de CalzArte guardado en RGE Studio, un correo por cada evento de cuenta:
- confirmación al registrarse;
- bienvenida al confirmar la cuenta;
- enlace para restablecer la contraseña;
- aviso de seguridad cuando la contraseña cambia, sea por el enlace o desde «Mi cuenta»;
- confirmación del nuevo correo, enviada a la dirección nueva.

Los enlaces SHALL llevar a las páginas de la tienda en español con el token de Vendure.

#### Scenario: Registro y bienvenida
- **GIVEN** una persona que crea su cuenta con correo, celular y contraseña
- **WHEN** se registra y luego abre el enlace del correo
- **THEN** recibe «Confirma tu correo en CalzArte» con el enlace a `/es/verify?token=` y, al confirmar, «Bienvenido a CalzArte»

#### Scenario: Cambio de contraseña desde Mi cuenta
- **GIVEN** un cliente con sesión iniciada
- **WHEN** cambia su contraseña
- **THEN** recibe «Tu contraseña de CalzArte cambió» con la fecha y un enlace para restablecerla si no fue él

### Requirement: Correos de compra sin duplicados por taller
El cliente SHALL recibir una notificación de compra por pedido principal, al quedar reservado, con el importe y los pares de cada taller, el total, el plazo y el enlace para pagar. Por cada pedido de taller SHALL recibir:
- el recibo cuando se confirma el pago, con método, referencia, pares y totales;
- el aviso de envío con transportista, guía y dirección;
- el aviso de cancelación con el motivo.

El pedido principal MUST NOT enviar recibo, envío ni cancelación.

#### Scenario: Pedido con dos talleres
- **GIVEN** un carrito con pares de dos talleres
- **WHEN** se reserva, un taller aprueba el comprobante y lo despacha, y el otro lo rechaza indicando el motivo
- **THEN** el cliente recibe una notificación de compra con ambos talleres, un recibo y un aviso de envío del primero, y un aviso de cancelación del segundo con el motivo, sin correos repetidos

#### Scenario: Reserva vencida
- **GIVEN** un pedido de taller sin pagar cuyo plazo vence
- **WHEN** el worker lo cancela
- **THEN** el cliente recibe la cancelación con el motivo «La reserva venció antes de que se confirmara el pago.»

### Requirement: Avisos al taller
El taller SHALL recibir en el correo de administración de su perfil:
- un aviso cuando el comprador adjunta un comprobante, con importe, institución, referencia y vencimiento;
- un aviso cuando se confirma el pago de su pedido, con los pares por SKU, el cliente, la dirección y el envío elegido.

Ambos SHALL enlazar a «Pagos y despacho» del dashboard.

#### Scenario: Comprobante del comprador
- **GIVEN** un pedido reservado con un taller que acepta transferencia o billetera digital
- **WHEN** el comprador adjunta el comprobante de ese taller
- **THEN** el taller recibe «Comprobante por revisar» con el código de su pedido

### Requirement: Entrega configurable
Con `SMTP_HOST` configurado, el servidor SHALL enviar por SMTP y SHALL exigir `EMAIL_FROM` al arrancar. Sin `SMTP_HOST`, SHALL guardar los correos como archivos del buzón de desarrollo. Los textos de pedidos escritos por el taller (por ejemplo, el motivo de un rechazo) SHALL escaparse como HTML.

#### Scenario: Producción sin proveedor de correo
- **GIVEN** un servidor sin `SMTP_HOST`
- **WHEN** ocurre un evento con correo
- **THEN** el correo se genera como archivo y no se envía fuera del servidor

### Requirement: Marca de la tienda en los correos
Cada correo transaccional SHALL mostrar en el encabezado el logo de la tienda, con enlace a la tienda, y en el pie su isotipo. Las imágenes SHALL ser PNG publicados por la tienda y cargados desde su URL pública. Con las imágenes bloqueadas, el encabezado SHALL mostrar «CalzArte» como texto alternativo legible.

#### Scenario: Correo con imágenes
- **WHEN** una clienta pide restablecer su contraseña
- **THEN** el correo muestra el logo de la tienda en el encabezado y el isotipo sobre «¿Necesitas ayuda?», ambos cargados desde `/brand/email/` de la tienda

#### Scenario: Imágenes bloqueadas
- **GIVEN** un cliente de correo que bloquea las imágenes
- **WHEN** abre cualquier correo de CalzArte
- **THEN** el encabezado muestra «CalzArte» en blanco sin texto superpuesto

### Requirement: Correos del registro y del estado de talleres
El registro de un taller pendiente de aprobación SHALL enviar al correo de administración del taller la confirmación de la solicitud y, si hay correo de soporte técnico en Ayuda y soporte, un aviso a ese correo con los datos y el enlace a la solicitud. Aprobar o reactivar, rechazar y suspender un taller SHALL enviarle un correo con el nuevo estado y, al rechazar o suspender, el motivo.

#### Scenario: Solicitud nueva
- **GIVEN** el correo de soporte técnico configurado en Ayuda y soporte
- **WHEN** un taller completa el registro en la tienda
- **THEN** el taller recibe «Recibimos la solicitud de …» y el correo de soporte recibe «Nueva solicitud de taller: …» con el botón «Revisar la solicitud»

#### Scenario: Rechazo con motivo
- **WHEN** el superadministrador rechaza la solicitud indicando «El RUC no coincide con el nombre comercial»
- **THEN** el taller recibe «Tu solicitud de … no fue aprobada» con ese motivo

#### Scenario: Sin correo de administrador
- **GIVEN** el correo de soporte técnico vacío
- **WHEN** un taller se registra
- **THEN** el taller recibe su confirmación, no se envía aviso al administrador y no se registra ningún error

### Requirement: Aviso de plazo de pago extendido
Cuando el taller extiende el plazo de pago de un pedido, el comprador SHALL recibir un correo con el taller, el código del pedido, el nuevo plazo, el acuerdo registrado y un enlace para pagar.

#### Scenario: Extensión de 24 horas
- **WHEN** Taller Artesanal El Colibrí extiende 24 horas el plazo del pedido 2RTAGMWJCB38KLPL
- **THEN** el comprador recibe «Tienes más tiempo para pagar tu pedido 2RTAGMWJCB38KLPL», con la nueva hora límite y el acuerdo

### Requirement: Correo para restablecer la contraseña del panel
Cuando un administrador pide restablecer su contraseña, el sistema SHALL enviarle «Restablece tu contraseña del panel de CalzArte», con un botón al inicio de sesión del dashboard que lleva el token en el fragmento de la dirección. El correo SHALL indicar que el enlace vence en una hora y sirve una sola vez.

#### Scenario: Enlace del correo
- **WHEN** Ana, de Taller Uno, pide el enlace
- **THEN** recibe el correo y su botón abre `/dashboard/login#restablecer=<token>`

### Requirement: Documentos del envío
Cuando el taller lo pida, el comprador SHALL recibir un correo «Documentos del envío de tu pedido» con el transportista, la guía y las guías de remisión y la factura electrónica del despacho adjuntas. El taller SHALL poder reenviarlo.

#### Scenario: Reenvío
- **WHEN** el despachador pulsa «Enviar al cliente» en un pedido despachado
- **THEN** el comprador recibe el correo con los documentos que tiene el pedido

### Requirement: Correo de bloqueo por strikes
Cuando un taller quede bloqueado por 3 strikes, su correo de administración SHALL recibir el aviso «Bloqueamos el acceso de {taller} por 3 strikes» con los strikes como motivo y la indicación de acercarse al GAD Cevallos.

#### Scenario: Tercer strike
- **WHEN** el GAD Cevallos registra el tercer strike de un taller
- **THEN** su correo de administración recibe el aviso de bloqueo con los tres strikes

### Requirement: Aviso de comprobante rechazado con la reserva vigente
Cuando el taller rechaza un comprobante y retiene la reserva, el comprador SHALL recibir un correo con el taller, el código del pedido, el motivo, el plazo de la reserva y un enlace a su pedido para enviar otro comprobante.

#### Scenario: Referencia ilegible
- **WHEN** Wonderland rechaza con la reserva retenida el comprobante del pedido AGG-1 por «La referencia no se lee»
- **THEN** el comprador recibe «Envía otro comprobante para tu pedido AGG-1», con el motivo, el plazo y el enlace al pedido
