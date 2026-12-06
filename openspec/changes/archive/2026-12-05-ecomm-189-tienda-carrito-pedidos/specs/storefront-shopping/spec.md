## ADDED Requirements

### Requirement: Enlace de verificación de 15 minutos
El enlace para verificar el correo de una cuenta nueva SHALL vencer a los 15 minutos, y el correo SHALL decirlo. Con el enlace vencido, y en la página que pide revisar el correo, la tienda SHALL permitir pedir un enlace nuevo con el correo de la cuenta. La respuesta SHALL ser la misma exista o no la cuenta, y el servidor SHALL limitar los pedidos por correo.

#### Scenario: Enlace vencido
- **GIVEN** Ana se registró hace 20 minutos y no abrió el correo
- **WHEN** abre el enlace de verificación
- **THEN** la tienda dice que el enlace venció y le ofrece pedir uno nuevo
- **AND** al escribir su correo recibe un enlace que vale 15 minutos

### Requirement: Carrito lateral con cabecera, pie y cantidades
El carrito lateral SHALL tener una cabecera fija, con el título y el botón para cerrarlo, y un pie fijo, con el total destacado y «Completar datos y reservar»; los pares se desplazan entre ellos. Cada par SHALL tener botones para disminuir y aumentar la cantidad y para quitarlo. El servidor SHALL validar las existencias de cada cambio y la tienda SHALL mostrar su error junto al par.

#### Scenario: Aumentar un par
- **GIVEN** un cliente con 1 par del Botín Urban en el carrito lateral
- **WHEN** pulsa «Aumentar»
- **THEN** la línea muestra 2 pares y el total del pie se actualiza

#### Scenario: Sin más existencias
- **GIVEN** un par cuyo taller no tiene más existencias
- **WHEN** el cliente pulsa «Aumentar»
- **THEN** la cantidad no cambia y el par muestra el motivo

### Requirement: Fecha de la cabecera del pedido en una fila
La fecha y hora de la cabecera del detalle del pedido SHALL ir en una sola fila, sin salto de línea, en pantallas desde 640 px de ancho.

#### Scenario: Pedido con fecha larga
- **WHEN** el comprador abre un pedido del miércoles 25 de noviembre de 2026
- **THEN** la fecha y la hora se leen en una sola fila bajo el código del pedido

### Requirement: Aviso de pago aprobado por el taller
Cuando un taller aprueba el comprobante de un pedido, la tienda SHALL abrir un modal que lo avise al comprador, en el detalle del pedido y en «Mis pedidos», sin recargar la página y una sola vez por pedido de taller en ese navegador. Un pago con PayPal, que no pasa por la revisión del taller, SHALL NOT abrir este aviso.

#### Scenario: Aprobación con la página abierta
- **GIVEN** un comprador con el detalle de su pedido abierto y el comprobante de GUSMAR en revisión
- **WHEN** GUSMAR aprueba el comprobante
- **THEN** en menos de un minuto se abre un modal con GUSMAR y «Pago aprobado»

### Requirement: Todos los pagos confirmados
Con el pago de todos los talleres vigentes confirmado y antes del despacho, el detalle del pedido SHALL mostrar el bloque «Todos los pagos fueron confirmados» en lugar de «Tu pago está en revisión», y SHALL mostrar una vez por pedido en ese navegador un aviso flotante arriba a la derecha.

#### Scenario: El último taller aprueba
- **GIVEN** un pedido de Wonderland y GUSMAR con el pago de Wonderland confirmado y el de GUSMAR en revisión
- **WHEN** GUSMAR aprueba el comprobante
- **THEN** el bloque dice «Todos los pagos fueron confirmados» y aparece el aviso flotante

### Requirement: WhatsApp del taller en los productos del pedido
En «Productos del pedido», el encabezado de cada taller SHALL tener «Escribir por WhatsApp» si el taller publica su número, con un mensaje que menciona el pedido del taller.

#### Scenario: Taller con WhatsApp
- **GIVEN** un pedido con pares de GUSMAR, que publica su WhatsApp
- **WHEN** el comprador abre el detalle
- **THEN** el bloque de GUSMAR tiene «Escribir por WhatsApp», que abre el chat con el código del pedido
