## MODIFIED Requirements

### Requirement: Cabecera del pedido con datos clave
El detalle de un pedido en «Mis pedidos» SHALL mostrar en su cabecera el código, la fecha y hora en que se hizo y el avance general. Debajo del título y la fecha SHALL ir una sola fila con el avance de cada taller y su badge de estado. SHALL incluir también el total, los pares, los talleres y el envío. Cada taller SHALL mostrarse como un badge que abre su página. El envío SHALL mostrar su costo; si una promoción lo descuenta, SHALL mostrar el costo tachado y que es gratis por promoción, y el resumen SHALL mostrar el costo del envío con el descuento aparte.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido con pares de dos talleres
- **THEN** la cabecera muestra el código, la fecha y la hora, el estado general, una fila con el avance de cada taller, el total, los pares, los dos talleres como enlaces y el envío

#### Scenario: Envío gratis por promoción
- **GIVEN** un pedido con $12,35 de envío y la promoción «Envío Gratis en Calzado sobre $50»
- **WHEN** el comprador abre el pedido
- **THEN** el bloque «Envío» muestra $12,35 tachado y «Gratis por promoción», y el resumen muestra el envío de $12,35 y el descuento de la promoción

### Requirement: Contadores de pago por taller
Cada contador del plazo de pago SHALL mostrar el nombre del taller junto al código de su pedido. El contador flotante SHALL mostrar un temporizador por plazo, con los talleres que vencen a la vez. Si un taller dio más tiempo, su temporizador SHALL ir aparte. Con el pago confirmado, el bloque SHALL decir que los pares ya están separados y descontados del stock del taller. Cuando ese pedido se despacha, su bloque SHALL desaparecer.

#### Scenario: Un taller dio más tiempo
- **GIVEN** un carrito de Wonderland y Calzado Rossy, y Wonderland extendió su plazo una hora
- **WHEN** el comprador mira el contador flotante
- **THEN** ve dos temporizadores: el de Calzado Rossy y el de Wonderland, con una hora más

#### Scenario: Pedido pagado y despachado
- **GIVEN** Wonderland con el pago confirmado y el pedido despachado, y Rossy con el pago confirmado sin despachar
- **WHEN** el comprador abre el pedido
- **THEN** solo ve el bloque de Rossy, que dice que sus pares están separados y descontados del stock

## ADDED Requirements

### Requirement: Iconos en la sesión de la cabecera
La cabecera de la tienda SHALL mostrar «Ingresar» con un icono de inicio de sesión. El menú de la cuenta SHALL mostrar cada opción con su icono: perfil, pedidos y cerrar sesión.

#### Scenario: Comprador con sesión
- **WHEN** un comprador con sesión abre el menú de su cuenta
- **THEN** ve «Perfil», «Mis pedidos» y «Cerrar sesión», cada uno con su icono
