## ADDED Requirements

### Requirement: Campana de avisos del comprador
Con sesión iniciada, la cabecera SHALL mostrar una campana con los cambios de los pedidos movidos en los últimos 14 días (pago, alistamiento, despacho, entrega, cancelación y comprobante rechazado) y los strikes vigentes de ese plazo. La campana SHALL decir cuántos avisos hay sin descartar, también a un lector de pantalla, y cada aviso de un pedido SHALL llevar a su detalle.

#### Scenario: Despacho de un pedido
- **GIVEN** una compradora con un pedido que su taller acaba de despachar
- **WHEN** abre la campana
- **THEN** ve el aviso con el taller, el código del pedido y «Ver pedido»

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión abre la tienda
- **THEN** la cabecera no muestra la campana

### Requirement: Descartar avisos del comprador
Cada aviso de la campana SHALL poder descartarse con un botón o deslizándolo. Un aviso descartado no SHALL volver en ese navegador, salvo que el pedido cambie de estado.

#### Scenario: Descartar y avanzar
- **GIVEN** un comprador que descartó el aviso «Pago aprobado» de un pedido
- **WHEN** el taller despacha ese pedido
- **THEN** la campana muestra el aviso del despacho y no el del pago

### Requirement: Ayuda al elegir una contraseña
Los formularios que piden una contraseña nueva (crear cuenta, restablecerla, cambiarla y registrar un taller) SHALL mostrar mientras se escribe qué tan difícil es de adivinar, con una palabra y no solo con color, y qué le falta. La tienda SHALL exigir de 8 a 72 caracteres, como el servidor; el resto SHALL ser una sugerencia que no bloquea el envío. La contraseña no SHALL enviarse a ningún servicio para evaluarla.

#### Scenario: Palabra común con un año
- **WHEN** una persona escribe «Ecuador2024» al crear su cuenta
- **THEN** la tienda dice que es muy débil porque contiene «ecuador» y el año 2024
- **AND** puede enviar el formulario, porque cumple el largo exigido

#### Scenario: Contraseña corta
- **WHEN** escribe «abc»
- **THEN** la tienda dice que tiene 3 de los 8 caracteres exigidos y no envía el formulario

### Requirement: Búsqueda y sugerencia en la página 404
La página 404 SHALL mostrar la dirección pedida y, si se parece a una página de la tienda, SHALL sugerirla. SHALL tener un buscador de páginas y categorías que también lleve a buscar el texto en el catálogo, manejable con el teclado.

#### Scenario: Dirección mal escrita
- **WHEN** un visitante abre `/es/workshop`
- **THEN** recibe HTTP 404 y la página le sugiere «Ver talleres»

#### Scenario: Dirección que no se parece a ninguna
- **WHEN** abre una dirección sin parecido con las páginas de la tienda
- **THEN** la página no sugiere nada y conserva el buscador y los enlaces

### Requirement: Estado del pedido como sello
El detalle del pedido SHALL mostrar su estado actual como un sello con el texto del estado, y la confirmación de la compra SHALL llevar el sello «Confirmado» con la fecha. Al cambiar el estado con la página abierta, el sello SHALL cambiar sin recargar y anunciarse a un lector de pantalla. Con movimiento reducido el sello SHALL aparecer sin animación.

#### Scenario: El taller despacha
- **GIVEN** un comprador con el detalle de su pedido abierto
- **WHEN** el taller despacha el pedido
- **THEN** el sello pasa a «Despachado» sin recargar la página

### Requirement: Resumen de compra como recibo
El resumen del checkout, el detalle del pedido y la confirmación SHALL mostrar los montos como un recibo, con una fila por concepto, el total destacado y el código del pedido en texto. Las barras del recibo son decorativas y SHALL quedar ocultas para un lector de pantalla. El checkout no SHALL salirse a lo ancho en pantallas desde 280 px.

#### Scenario: Resumen en el celular
- **GIVEN** un comprador en el checkout con un celular de 390 px
- **WHEN** llega al paso de dirección
- **THEN** la página no se desplaza a lo ancho y el total se ve sin desplegar el resumen
