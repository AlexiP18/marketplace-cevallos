## MODIFIED Requirements

### Requirement: Un solo envío para talleres adscritos
Los talleres del carrito con el envío comunitario activado, si son dos o más, SHALL ir en un único envío con su peso total, desde Cevallos, con un transportista de la lista. Los demás talleres SHALL elegir y pagar su envío por separado. El costo del envío comunitario SHALL repartirse solo entre los talleres del grupo, según el peso de sus pares. Lo SHALL consolidar el almacén de turno.

#### Scenario: Envío comunitario
- **GIVEN** Wonderland (2 kg) y GUSMAR (1 kg) con envío comunitario
- **WHEN** el comprador elige Servientrega a Quito por $6,90
- **THEN** paga un solo envío, Wonderland lleva $4,60 y GUSMAR $2,30, y lo consolida el almacén de turno

#### Scenario: Un taller no adscrito
- **GIVEN** un carrito de Wonderland con envío comunitario y Rossy sin él
- **WHEN** el comprador elige el envío
- **THEN** elige y paga el envío de cada taller, porque un solo taller con envío comunitario no forma grupo

#### Scenario: Envío mixto
- **GIVEN** Wonderland y GUSMAR con envío comunitario y Rossy sin él
- **WHEN** el comprador elige el envío
- **THEN** Wonderland y GUSMAR van en un solo envío, Rossy elige el suyo por separado y el total suma ambos

## ADDED Requirements

### Requirement: Entrega propia en el envío comunitario
La entrega propia del taller SHALL ofrecerse en el envío comunitario solo si todos los talleres del grupo la ofrecen y su cobertura llega a la dirección del comprador. La SHALL hacer el taller del grupo con más peso, al costo de su cobertura, sin turno de la rotación.

#### Scenario: Un taller no llega
- **GIVEN** Wonderland y GUSMAR con envío comunitario, GUSMAR con entrega propia en Cevallos y Wonderland solo en Ambato
- **WHEN** el comprador de Cevallos elige el envío
- **THEN** el envío comunitario no ofrece la entrega propia
