## MODIFIED Requirements

### Requirement: Contadores de pago por taller
Cada contador del plazo de pago SHALL mostrar el nombre del taller junto al código de su pedido. El contador flotante SHALL mostrar un temporizador por plazo, con los talleres que vencen a la vez. Si un taller dio más tiempo, su temporizador SHALL ir aparte. Con el pago confirmado, el bloque de ese taller SHALL desaparecer.

#### Scenario: Un taller dio más tiempo
- **GIVEN** un carrito de Wonderland y Calzado Rossy, y Wonderland extendió su plazo una hora
- **WHEN** el comprador mira el contador flotante
- **THEN** ve dos temporizadores: el de Calzado Rossy y el de Wonderland, con una hora más

#### Scenario: Pedido pagado y despachado
- **GIVEN** Wonderland con el pago confirmado y el pedido despachado, Rossy con el pago confirmado sin despachar y Andino con el pago pendiente
- **WHEN** el comprador abre el pedido
- **THEN** solo ve el bloque de Andino

## ADDED Requirements

### Requirement: Aviso de despacho al comprador
Cuando el pedido de un taller pase a despachado, la tienda SHALL abrir un modal que lo avise al comprador. SHALL mostrarse en el detalle del pedido y en «Mis pedidos», sin recargar la página, una sola vez por pedido de taller en ese navegador.

#### Scenario: Despacho con la página abierta
- **GIVEN** un comprador con el detalle de su pedido abierto
- **WHEN** el taller confirma el despacho
- **THEN** en menos de un minuto se abre un modal con el taller y el estado «Despachado»

### Requirement: Bloque de tiempo pagado
Cuando el pago del pedido de un taller quede confirmado, la tienda SHALL avisarlo con un mensaje arriba a la derecha, una vez por pedido de taller. El mensaje SHALL decir que los pares ya están separados y descontados del stock del taller.

#### Scenario: El taller aprueba el comprobante
- **GIVEN** un comprador con el bloque de tiempo del taller A visible
- **WHEN** el taller A aprueba el comprobante
- **THEN** el bloque del taller A desaparece y un mensaje avisa que su pago quedó confirmado

### Requirement: Desglose del envío en el resumen
El resumen del pedido SHALL desglosar el costo del envío en envío comunitario y envío aparte por taller, cuando la suma coincida con el envío del pedido. Una promoción de envío gratis SHALL indicar el monto de envío que cubre.

#### Scenario: Envío comunitario y aparte con envío gratis
- **GIVEN** un carrito de $60 con dos talleres en envío comunitario y uno aparte
- **WHEN** el comprador revisa el resumen
- **THEN** ve el envío comunitario, el envío aparte del tercer taller y la promoción con el monto que descuenta

### Requirement: Sonido de cobro con PayPal
Al confirmarse un pago con PayPal, la tienda SHALL reproducir un sonido de cobro si el comprador tiene activado el sonido.

#### Scenario: Pago aprobado
- **WHEN** PayPal aprueba el pago y el servidor lo registra
- **THEN** suena el cobro y la tienda sigue al pedido

### Requirement: Redirección tras el pago sin error visible
Cuando un comprobante o un pago con PayPal completen el pedido, la tienda SHALL llevar al comprador a su pedido sin mostrar «NEXT_REDIRECT» ni otro error.

#### Scenario: Último comprobante
- **WHEN** el comprador envía el comprobante del último taller pendiente
- **THEN** la tienda abre su pedido en «Mis pedidos» y no muestra ningún error
