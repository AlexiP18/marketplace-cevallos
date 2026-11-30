## ADDED Requirements

### Requirement: Modal del comprobante rechazado con cabecera y pie
El modal «Tu comprobante fue rechazado» SHALL tener una cabecera fija (icono, título, descripción y cerrar), un cuerpo desplazable con cada pedido rechazado y un pie fijo con «Cerrar», como los demás modales de la tienda.

#### Scenario: Varios pedidos rechazados
- **GIVEN** un comprador con dos pedidos de taller rechazados
- **WHEN** abre el aviso en la pantalla de un celular
- **THEN** la cabecera y el pie siguen visibles mientras desplaza los dos pedidos

### Requirement: Preguntar por otros números desde «Mide tu pie»
En la tabla de «Mide tu pie», los números que el producto no tiene SHALL decir «Sin stock». Si el número recomendado no está en el producto o está agotado en la combinación elegida, y el taller publica su WhatsApp, el modal SHALL ofrecer un botón para preguntarle por WhatsApp, con el producto y el número en el mensaje.

#### Scenario: Número fuera del rango
- **GIVEN** un producto del 23 al 34 de un taller con WhatsApp
- **WHEN** el comprador mide un pie del número 38
- **THEN** ve el aviso de que su número no está y el botón «Preguntar por WhatsApp», que abre el chat del taller con el mensaje sobre el número 38

### Requirement: Quitar la opción elegida en la ficha
En la ficha, un segundo clic sobre la opción elegida (o Espacio o Intro con el foco en ella) SHALL quitarla, y las opciones de las otras características que había desactivado SHALL volver a poder elegirse. «Limpiar selección» SHALL mostrarse con un icono.

#### Scenario: Liberar las tallas
- **GIVEN** el color negro elegido y la talla 39 desactivada porque no hay negro en 39
- **WHEN** el comprador vuelve a hacer clic en negro
- **THEN** negro deja de estar elegido y la talla 39 se puede elegir

### Requirement: Pedidos rápidos al taller por WhatsApp en el pago
En el paso de pago, junto a «Coordinar por WhatsApp», la tienda SHALL ofrecer «Solicitar más tiempo», «Solicitar una rebaja» y «Pedir ayuda». Cada uno SHALL abrir el chat del taller con un mensaje ya escrito que incluye el pedido y el importe y, para pedir más tiempo, el plazo de pago si lo hay.

#### Scenario: Pedir más tiempo
- **GIVEN** un pedido por pagar con plazo hasta las 18:30
- **WHEN** el comprador pulsa «Solicitar más tiempo»
- **THEN** se abre WhatsApp con el taller y un mensaje con el código del pedido, el importe y el plazo
