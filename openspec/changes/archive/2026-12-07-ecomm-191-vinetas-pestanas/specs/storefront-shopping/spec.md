## MODIFIED Requirements

### Requirement: Resumen del pedido por taller
El resumen del checkout SHALL agrupar los pares por taller, con una línea separadora y el nombre del taller en el medio, que SHALL enlazar a la página del taller. Bajo el nombre de cada taller del envío comunitario SHALL ir el badge «Envío comunitario», con un icono de información que explica cómo funciona al pasar el cursor, al enfocarlo o al tocarlo. Cada producto SHALL mostrar su color, talla, capellada y suela con su etiqueta, y la cantidad con el precio unitario.

#### Scenario: Dos talleres
- **WHEN** el carrito tiene pares de Wonderland y Rossy
- **THEN** el resumen muestra los de Wonderland bajo su nombre y los de Rossy bajo el suyo, y cada nombre abre la página del taller

#### Scenario: Taller del envío comunitario
- **GIVEN** Wonderland y GUSMAR con envío comunitario y Rossy sin él
- **WHEN** el comprador pasa el cursor por el icono de información bajo Wonderland
- **THEN** ve que su envío va en un solo paquete con el de GUSMAR, que lo despacha el taller de turno y que el costo se reparte en partes iguales; Rossy no lleva el badge

#### Scenario: Características del par
- **GIVEN** un par «San Valentín» negro, blanco y café, talla 29, capellada de cuero y suela de caucho
- **WHEN** el comprador mira el resumen
- **THEN** ve «San Valentín» y debajo Color, Talla, Capellada y Suela con sus valores, en lugar del nombre de la variante en una línea

### Requirement: Campo de cupón por taller en el pago
El bloque de cada taller del paso «Pago» SHALL ofrecer la viñeta «Cupón», cerrada al inicio, junto al importe que se paga a ese taller, mientras esa parte se puede pagar. Al pulsarla SHALL desplegar el campo «¿Tienes un cupón de {taller}?». Con el cupón aplicado, la viñeta SHALL mostrar el código, y el bloque el descuento y la opción de quitarlo. Si el cupón no vale, SHALL mostrar el motivo junto al campo.

#### Scenario: Cupón de otro taller
- **WHEN** el comprador escribe en el bloque de Rossy un cupón de Wonderland
- **THEN** ve que el cupón no es de Rossy o no existe, y el importe no cambia

#### Scenario: Campo visible
- **WHEN** el comprador abre el bloque de Rossy
- **THEN** ve la viñeta «Cupón» cerrada y, al pulsarla, el campo del cupón

### Requirement: Pedidos rápidos al taller por WhatsApp en el pago
En el paso de pago, la viñeta «WhatsApp y preguntas» de cada taller, cerrada al inicio, SHALL desplegar «Coordinar por WhatsApp», «Solicitar más tiempo», «Solicitar una rebaja» y «Pedir ayuda». Cada uno SHALL abrir el chat del taller con un mensaje ya escrito que incluye el pedido y el importe y, para pedir más tiempo, el plazo de pago si lo hay. Solo una viñeta del taller SHALL quedar abierta a la vez.

#### Scenario: Pedir más tiempo
- **GIVEN** un pedido por pagar con plazo hasta las 18:30
- **WHEN** el comprador abre «WhatsApp y preguntas» y pulsa «Solicitar más tiempo»
- **THEN** se abre WhatsApp con el taller y un mensaje con el código del pedido, el importe y el plazo

#### Scenario: Una viñeta abierta
- **GIVEN** la viñeta «Cupón» abierta
- **WHEN** el comprador pulsa «WhatsApp y preguntas»
- **THEN** se cierra el cupón y se despliega el bloque de WhatsApp

### Requirement: WhatsApp del taller en los productos del pedido
En «Productos del pedido», la fila del nombre de cada taller SHALL tener una viñeta compacta de WhatsApp si el taller publica su número, con un mensaje que menciona el pedido del taller. Su nombre accesible SHALL ser «Escribir a {taller} por WhatsApp».

#### Scenario: Taller con WhatsApp
- **GIVEN** un pedido con pares de GUSMAR, que publica su WhatsApp
- **WHEN** el comprador abre el detalle
- **THEN** la fila de GUSMAR tiene la viñeta de WhatsApp, que abre el chat con el código del pedido
