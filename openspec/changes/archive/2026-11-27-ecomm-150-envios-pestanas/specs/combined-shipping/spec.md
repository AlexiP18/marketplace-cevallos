## MODIFIED Requirements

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
