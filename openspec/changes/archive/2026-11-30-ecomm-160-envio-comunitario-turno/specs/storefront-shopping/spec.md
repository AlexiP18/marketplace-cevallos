## MODIFIED Requirements

### Requirement: Resumen del pedido por taller
El resumen del checkout SHALL agrupar los pares por taller, con una línea separadora y el nombre del taller en el medio, que SHALL enlazar a la página del taller. Bajo el nombre de cada taller del envío comunitario SHALL ir el badge «Envío comunitario», con un icono de información que explica cómo funciona al pasar el cursor, al enfocarlo o al tocarlo.

#### Scenario: Dos talleres
- **WHEN** el carrito tiene pares de Wonderland y Rossy
- **THEN** el resumen muestra los de Wonderland bajo su nombre y los de Rossy bajo el suyo, y cada nombre abre la página del taller

#### Scenario: Taller del envío comunitario
- **GIVEN** Wonderland y GUSMAR con envío comunitario y Rossy sin él
- **WHEN** el comprador pasa el cursor por el icono de información bajo Wonderland
- **THEN** ve que su envío va en un solo paquete con el de GUSMAR, que lo despacha el taller de turno y que el costo se reparte en partes iguales; Rossy no lleva el badge
