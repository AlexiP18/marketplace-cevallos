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
Si el carrito tiene al menos dos talleres y todos tienen el envío comunitario activado, el comprador SHALL pagar un único envío con el peso total, desde Cevallos, con un transportista de la lista. Su costo SHALL repartirse entre los pedidos de cada taller según el peso de sus pares. Lo SHALL consolidar el almacén de turno.

#### Scenario: Envío comunitario
- **GIVEN** Wonderland (2 kg) y GUSMAR (1 kg) con envío comunitario
- **WHEN** el comprador elige Servientrega a Quito por $6,90
- **THEN** paga un solo envío, Wonderland lleva $4,60 y GUSMAR $2,30, y lo consolida el almacén de turno

#### Scenario: Un taller no adscrito
- **WHEN** uno de los talleres del carrito no tiene envío comunitario
- **THEN** el comprador elige y paga el envío de cada taller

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
