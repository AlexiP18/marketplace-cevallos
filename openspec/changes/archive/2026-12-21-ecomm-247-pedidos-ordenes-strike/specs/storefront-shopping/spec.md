## ADDED Requirements

### Requirement: Número de orden y grupos en «Mis pedidos»
«Mis pedidos» SHALL mostrar en la primera columna el número de orden de cada compra, que empieza en 1 con la primera del cliente y no cambia, con su código y un badge por taller con sus pares y cómo quedó. La lista SHALL ir de la compra más reciente a la más antigua.

#### Scenario: Compra de varios talleres
- **GIVEN** la compra 40 de un cliente, con 2 pares de Wonderland y 1 de Calzado Janmart
- **WHEN** abre «Mis pedidos»
- **THEN** la primera fila dice «#40» y tiene los badges «Wonderland 2 pares» y «Calzado Janmart 1 par»

### Requirement: Pedidos según quién los canceló
«Mis pedidos» SHALL filtrar las compras en «Confirmados», «Cancelados por el taller» y «Cancelados por mí», y en «Por confirmar» mientras haya alguna que espera el pago. Una compra SHALL estar en el grupo de cada uno de sus talleres. Es del cliente la cancelación de una reserva que venció sin comprobante; con un comprobante enviado, es del taller.

#### Scenario: Reserva vencida sin pagar
- **GIVEN** una compra cuya reserva venció sin que el cliente enviara el comprobante
- **WHEN** el cliente abre «Cancelados por mí»
- **THEN** la encuentra ahí y no en «Cancelados por el taller»

#### Scenario: Un taller pagado y otro que rechazó
- **GIVEN** una compra con un taller pagado y otro que rechazó el comprobante
- **WHEN** el cliente recorre los grupos
- **THEN** la encuentra en «Confirmados» y en «Cancelados por el taller»

### Requirement: Dirección con encabezado y pie fijos
El modal para agregar o editar una dirección en «Mi cuenta» SHALL caber en la pantalla, con el título y los botones siempre a la vista; solo los campos SHALL desplazarse.

#### Scenario: Pantalla baja
- **WHEN** el cliente abre «Agregar dirección» en una pantalla de 500 px de alto y baja hasta el teléfono
- **THEN** sigue viendo el título, «Cancelar» y «Guardar dirección»

## MODIFIED Requirements

### Requirement: Avance del pedido en vivo
El detalle de un pedido SHALL mostrar en su cabecera el avance del taller: Pendiente de pago, Pago en revisión, Pago aprobado, Alistamiento, Despachado, Entregado o Cancelado; con varios talleres, el de cada uno y en general el del más atrasado. SHALL actualizarse sin recargar, y los avisos de pago SHALL hablar de «el taller» si es uno solo. Un comprobante rechazado SHALL avisarse en un modal con el motivo y las opciones del comprador.

#### Scenario: El taller empieza a alistar
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el pago aprobado
- **WHEN** el taller escanea el primer par en Alistamiento
- **THEN** en pocos segundos el distintivo pasa a «Alistamiento» con los pares alistados, sin recargar

#### Scenario: Un solo taller
- **WHEN** el taller de un pedido de un solo taller aprueba el pago
- **THEN** el aviso dice «El taller confirmó tu pago», no «Cada taller»

#### Scenario: Comprobante rechazado con el pedido abierto
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el comprobante en revisión
- **WHEN** el taller lo rechaza con el motivo «El monto no coincide»
- **THEN** en pocos segundos se abre un modal con ese motivo, «Volver a comprar» y los contactos que el taller publica; no se repite en la siguiente visita, pero la fila de ese taller conserva un ícono de alerta que lo abre

#### Scenario: Volver a comprar
- **WHEN** el comprador pulsa «Volver a comprar» en el modal
- **THEN** los mismos pares de ese taller se agregan al carrito con las reglas de stock de la tienda y se abre el carrito

### Requirement: Cabecera del pedido con datos clave
La cabecera de un pedido SHALL destacar el número de orden, con el código en segundo plano, la fecha, la hora y el avance general. SHALL tener una fila por taller con su logo, su código de pedido, su plazo de pago si corre y su estado. SHALL incluir el total, los pares, los talleres como badges que abren su página y el costo del envío; si una promoción lo descuenta, SHALL mostrarlo tachado y aclarar que es gratis por promoción.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido con pares de dos talleres
- **THEN** la cabecera muestra «Orden #» con su número, el código, la fecha y la hora, el estado general, una fila por taller con su logo, su código y su avance, el total, los pares, los dos talleres como enlaces y el envío

#### Scenario: Envío gratis por promoción
- **GIVEN** un pedido con $12,35 de envío y la promoción «Envío Gratis en Calzado sobre $50»
- **WHEN** el comprador abre el pedido
- **THEN** el bloque «Envío» muestra $12,35 tachado y «Gratis por promoción», y el resumen muestra el envío de $12,35 y el descuento de la promoción

#### Scenario: Reserva cancelada y reserva vencida
- **GIVEN** un pedido con un taller que canceló y otro cuya reserva venció
- **WHEN** el comprador pasa el cursor por el estado de cada uno, o lo enfoca
- **THEN** lee «Reserva cancelada» en el primero y «Reserva vencida y liberada» en el segundo; en una pantalla táctil lo ve bajo el código

#### Scenario: Comprobante rechazado de un taller
- **GIVEN** un pedido de tres talleres en el que uno rechazó el comprobante
- **WHEN** el comprador abre el pedido
- **THEN** solo la fila de ese taller tiene el ícono de alerta, que abre el modal con su motivo

### Requirement: Contadores de pago por taller
Cada contador del plazo de pago SHALL decir de qué taller es: en el pago, con su nombre junto al código de su pedido; en el detalle del pedido, dentro de la fila del taller. El contador flotante SHALL mostrar un temporizador por plazo, con los talleres que vencen a la vez. Si un taller dio más tiempo, su temporizador SHALL ir aparte. Con el pago confirmado, el contador de ese taller SHALL desaparecer.

#### Scenario: Un taller dio más tiempo
- **GIVEN** un carrito de Wonderland y Calzado Rossy, y Wonderland extendió su plazo una hora
- **WHEN** el comprador mira el contador flotante
- **THEN** ve dos temporizadores: el de Calzado Rossy y el de Wonderland, con una hora más

#### Scenario: Pedido pagado y despachado
- **GIVEN** Wonderland con el pago confirmado y el pedido despachado, Rossy con el pago confirmado sin despachar y Andino con el pago pendiente
- **WHEN** el comprador abre el pedido
- **THEN** solo la fila de Andino tiene contador

### Requirement: Modal del comprobante rechazado con cabecera y pie
El modal «Tu comprobante fue rechazado» SHALL tener una cabecera fija (icono, título, descripción y cerrar), un cuerpo desplazable con cada pedido rechazado y un pie fijo con «Cerrar», como los demás modales de la tienda. Los contactos del taller SHALL ser íconos en círculos de 44 px, con su nombre al pasar el cursor y para lectores de pantalla.

#### Scenario: Varios pedidos rechazados
- **GIVEN** un comprador con dos pedidos de taller rechazados
- **WHEN** abre el aviso en la pantalla de un celular
- **THEN** la cabecera y el pie siguen visibles mientras desplaza los dos pedidos

### Requirement: Datos personales bloqueados durante una compra
Con un carrito reservado o un pedido de un taller sin despachar, el servidor SHALL rechazar cambios del nombre, el celular, la cédula o RUC y el correo del cliente. En una compra de varios talleres con alguno cancelado, los que ya cobraron no SHALL bloquear los datos; los que esperan o revisan el pago, sí. La página SHALL explicarlo con un enlace al pedido. La contraseña SHALL poder cambiarse.

#### Scenario: Pago en revisión
- **GIVEN** un cliente con el comprobante de un taller en revisión
- **WHEN** intenta cambiar su celular
- **THEN** el servidor lo rechaza y «Mi perfil» muestra el aviso con el pedido

#### Scenario: Un taller cobró y los demás se cancelaron
- **GIVEN** una compra de tres talleres, uno con el pago confirmado y dos cancelados
- **WHEN** el cliente abre «Mi perfil»
- **THEN** no ve el aviso de la compra en proceso y puede cambiar sus datos
