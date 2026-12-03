# Envío comunitario

## Purpose

Permitir que los almacenes adscritos cobren un solo envío por carrito y coordinen entre ellos su despacho (ECOMM-118).

## Requirements

### Requirement: Preferencia de envío comunitario por almacén
El sistema SHALL permitir registrar si un almacén participa en el envío comunitario. La preferencia SHALL estar desactivada por defecto, SHALL pertenecer al vendedor del canal activo y SHALL cambiarse con un interruptor en la cabecera de Multivendedor → Envíos.

#### Scenario: El vendedor cambia su preferencia
- **WHEN** un administrador autorizado del canal de un vendedor cambia la preferencia
- **THEN** el sistema guarda el valor únicamente para ese vendedor

#### Scenario: Canal sin vendedor
- **WHEN** el canal activo no tiene un perfil de vendedor
- **THEN** el sistema no permite modificar la preferencia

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

### Requirement: Coordinación y notificaciones
Cada envío comunitario SHALL avisar a los talleres participantes en «Notificaciones», con la cantidad de no leídas en la campana del dashboard. Los participantes SHALL poder escribirse e indicar que entregaron sus pares. Solo el taller que consolida SHALL registrar la guía y marcar el envío como despachado. Si el pedido se cancela, el envío SHALL quedar cancelado y avisado.

#### Scenario: Despacho
- **WHEN** el taller que consolida registra la guía del transportista
- **THEN** el envío queda despachado y los demás talleres reciben el aviso

#### Scenario: Taller que no consolida
- **WHEN** un participante que no consolida intenta registrar la guía
- **THEN** el sistema lo rechaza

### Requirement: Turnos rotativos del envío comunitario
Cada envío comunitario SHALL consolidarlo el primer almacén adscrito, en orden fijo, que aún no tuvo turno en el ciclo; cuando todos lo tuvieron, SHALL empezar un ciclo nuevo. El turno SHALL asignarse una vez por pedido y el almacén de turno SHALL participar aunque no tenga pares en el pedido. El interruptor de Envíos SHALL mostrar a quién le toca el siguiente turno, con una explicación al pasar el cursor.

#### Scenario: Ciclo de tres almacenes
- **GIVEN** tres almacenes adscritos
- **WHEN** se reservan cuatro pedidos con envío comunitario
- **THEN** los tres primeros los consolida un almacén distinto cada uno y el cuarto empieza un ciclo nuevo

#### Scenario: Siguiente turno
- **GIVEN** los almacenes A, B y C adscritos, y A ya consolidó en el ciclo
- **WHEN** el almacenista de C abre Envíos
- **THEN** junto al interruptor ve «Siguiente turno: B» y, al pasar el cursor por el icono de información, cómo funciona la rotación

### Requirement: Entrega propia en el envío comunitario
La entrega propia del taller SHALL ofrecerse en el envío comunitario solo si todos los talleres del grupo la ofrecen y su cobertura llega a la dirección del comprador. La SHALL hacer el taller del grupo con más peso, al costo de su cobertura, sin turno de la rotación.

#### Scenario: Un taller no llega
- **GIVEN** Wonderland y GUSMAR con envío comunitario, GUSMAR con entrega propia en Cevallos y Wonderland solo en Ambato
- **WHEN** el comprador de Cevallos elige el envío
- **THEN** el envío comunitario no ofrece la entrega propia

### Requirement: Contacto del taller de turno
En el envío comunitario, el checkout SHALL mostrar qué taller tiene el siguiente turno de la rotación, o el taller que hace la entrega propia, con un botón para escribirle por WhatsApp si publica su número. El detalle del pedido SHALL mostrar el taller de turno asignado al reservar, con el mismo botón.

#### Scenario: Preguntar por el envío
- **GIVEN** un carrito de Wonderland y GUSMAR con envío comunitario, y el siguiente turno de GUSMAR
- **WHEN** el comprador llega al paso de envío
- **THEN** ve «Taller de turno: GUSMAR» y «Escribir por WhatsApp», que abre el chat de GUSMAR con un mensaje sobre el envío
