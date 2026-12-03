## MODIFIED Requirements

### Requirement: Un solo envío para talleres adscritos
Los talleres del carrito con el envío comunitario activado, si son dos o más, SHALL ir en un único envío con su peso total, desde Cevallos, con un transportista de la lista. Los demás talleres SHALL elegir y pagar su envío por separado, y ese costo SHALL ir completo a su taller. El costo del envío comunitario SHALL repartirse en partes iguales solo entre los talleres del grupo. Lo SHALL consolidar el almacén de turno.

#### Scenario: Envío comunitario
- **GIVEN** Wonderland (2 kg) y GUSMAR (1 kg) con envío comunitario
- **WHEN** el comprador elige Servientrega a Quito por $6,90
- **THEN** paga un solo envío, Wonderland y GUSMAR llevan $3,45 cada uno, y lo consolida el almacén de turno

#### Scenario: Un taller no adscrito
- **GIVEN** un carrito de Wonderland con envío comunitario y Rossy sin él
- **WHEN** el comprador elige el envío
- **THEN** elige y paga el envío de cada taller, porque un solo taller con envío comunitario no forma grupo

#### Scenario: Envío mixto
- **GIVEN** Wonderland y GUSMAR con envío comunitario y Rossy sin él
- **WHEN** el comprador elige el envío
- **THEN** Wonderland y GUSMAR van en un solo envío, Rossy elige el suyo por separado y el total suma ambos

## ADDED Requirements

### Requirement: Contacto del taller de turno
En el envío comunitario, el checkout SHALL mostrar qué taller tiene el siguiente turno de la rotación, o el taller que hace la entrega propia, con un botón para escribirle por WhatsApp si publica su número. El detalle del pedido SHALL mostrar el taller de turno asignado al reservar, con el mismo botón.

#### Scenario: Preguntar por el envío
- **GIVEN** un carrito de Wonderland y GUSMAR con envío comunitario, y el siguiente turno de GUSMAR
- **WHEN** el comprador llega al paso de envío
- **THEN** ve «Taller de turno: GUSMAR» y «Escribir por WhatsApp», que abre el chat de GUSMAR con un mensaje sobre el envío
