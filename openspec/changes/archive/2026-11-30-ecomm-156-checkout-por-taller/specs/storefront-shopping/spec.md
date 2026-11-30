## MODIFIED Requirements

### Requirement: Medios de pago del taller en el checkout
El checkout SHALL ofrecer como medios de pago la transferencia bancaria, la billetera digital y el PayPal del taller, en un bloque por taller con los medios que ofrece ese taller, y el comprador SHALL elegir uno en cada bloque. Si un taller ofrece uno solo, SHALL quedar elegido. El paso «Pago» SHALL mostrar a cada taller el medio elegido para él. No SHALL listar métodos de Vendure como «Standard Payment». Los textos SHALL hablar de pagar «a cada taller» solo cuando el carrito tiene productos de talleres distintos.

#### Scenario: Un solo taller
- **GIVEN** un carrito con productos de un solo taller que acepta solo transferencia
- **WHEN** el comprador llega a «Medio de pago»
- **THEN** ve el bloque del taller con «Transferencia bancaria» ya elegida, sin «Standard Payment» ni el texto «Pagar a cada taller»

#### Scenario: Talleres con medios distintos
- **GIVEN** Wonderland acepta transferencia y PayPal, y Rossy solo billetera
- **WHEN** el comprador elige PayPal para Wonderland
- **THEN** puede continuar con PayPal para Wonderland y billetera para Rossy, y el paso «Pago» muestra cada uno en su taller

## ADDED Requirements

### Requirement: Resumen del pedido por taller
El resumen del checkout SHALL agrupar los pares por taller, con una línea separadora y el nombre del taller en el medio, que SHALL enlazar a la página del taller.

#### Scenario: Dos talleres
- **WHEN** el carrito tiene pares de Wonderland y Rossy
- **THEN** el resumen muestra los de Wonderland bajo su nombre y los de Rossy bajo el suyo, y cada nombre abre la página del taller

### Requirement: Aviso y costo del envío por partes
En el paso de envío, el checkout SHALL avisar qué talleres no tienen el envío comunitario activado y que su envío va por separado. Con más de una parte, SHALL mostrar el costo de cada envío (el comunitario y el de cada taller separado) con su transportista, y el total.

#### Scenario: Un taller sin envío comunitario
- **GIVEN** Rossy sin envío comunitario en un carrito de tres talleres
- **WHEN** el comprador llega al paso de envío
- **THEN** ve «Rossy no tiene activado el envío comunitario: su envío va por separado» y, al elegir, el costo de cada parte y el total
