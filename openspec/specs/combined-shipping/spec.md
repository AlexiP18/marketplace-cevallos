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
Cada envío comunitario SHALL avisar a los talleres participantes en «Notificaciones», con la cantidad de no leídas en la campana del dashboard. El aviso inicial SHALL indicar a cada taller que entrega sus pares con su factura en «Pagos y despacho», y al almacén de turno que adjunta las guías y su factura en «Pagos y despacho → Envío comunitario». El detalle del envío SHALL mostrar el estado del pedido de cada taller y SHALL señalar al almacén de turno sin pares.

#### Scenario: Detalle con un pedido cancelado
- **GIVEN** un envío comunitario que consolida Rossy sin pares, con Wonderland pagado y el pedido de GUSMAR cancelado
- **WHEN** Wonderland abre el detalle del envío en «Notificaciones»
- **THEN** ve a Rossy como «Consolida (sin pares)», a Wonderland con «Pago confirmado» y a GUSMAR con «Cancelado», sin entrega pendiente

### Requirement: Despacho del envío comunitario
Los participantes del envío comunitario SHALL poder escribirse. Cada taller SHALL registrar en «Pagos y despacho» que entregó sus pares al almacén de turno, y solo el almacén de turno SHALL confirmar el despacho del envío comunitario. Si el pedido se cancela, el envío SHALL quedar cancelado y avisado.

#### Scenario: Despacho
- **WHEN** el almacén de turno confirma el despacho con la guía del transportista
- **THEN** el envío queda despachado y los demás talleres reciben el aviso

#### Scenario: Taller que no consolida
- **WHEN** un participante que no consolida intenta confirmar el despacho del envío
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

### Requirement: Entrega al almacén de turno
En un envío comunitario pendiente, cada taller con pares en el pedido SHALL entregarlos al almacén de turno. Para registrar la entrega, el pedido del taller SHALL tener el pago confirmado, todos los pares escaneados y su factura electrónica adjunta. Su pedido SHALL quedar «Entregado al turno», en Pago confirmado. Si el almacén de turno tiene pares en el pedido, SHALL marcarlos «Listos para el envío» con las mismas condiciones, y las pantallas MUST NOT presentarlo como una entrega a sí mismo.

#### Scenario: Entrega con la factura
- **GIVEN** el pedido de GUSMAR en un envío comunitario, pagado, con sus 3 pares escaneados y su factura adjunta
- **WHEN** el almacenista de GUSMAR registra la entrega al almacén de turno
- **THEN** el pedido queda «Entregado al turno» y el almacén de turno recibe el aviso

#### Scenario: Sin factura
- **GIVEN** el pedido de GUSMAR alistado sin factura electrónica
- **WHEN** el almacenista intenta registrar la entrega
- **THEN** el sistema pide adjuntar la factura y no registra la entrega

#### Scenario: Pares del almacén de turno
- **GIVEN** Wonderland consolida un envío y tiene 2 pares pagados, escaneados y con su factura
- **WHEN** el almacenista de Wonderland pulsa «Marcar listo para el envío»
- **THEN** el pedido queda «Listo para el envío» y la sección «Envío comunitario» ya no pide su entrega

### Requirement: Pedido entregado al turno
Mientras el envío comunitario esté pendiente, el taller SHALL NOT despachar su pedido por separado y SHALL poder deshacer la entrega. Con la entrega registrada, su factura electrónica SHALL NOT quitarse.

#### Scenario: Despacho por separado
- **WHEN** el almacenista de GUSMAR intenta despachar su pedido del envío comunitario con su propia guía
- **THEN** el sistema lo rechaza e indica que se entrega al almacén de turno

### Requirement: Despacho del envío comunitario por el almacén de turno
«Pagos y despacho» del almacén de turno SHALL tener una sección «Envío comunitario» con los envíos que consolida, con el pago, el alistamiento, la factura y la entrega de cada taller. El almacén de turno SHALL adjuntar la guía de remisión, la guía de envío y su factura electrónica del envío, y confirmar el despacho con el número de guía.

#### Scenario: Sección del almacén de turno
- **GIVEN** un envío comunitario que consolida Wonderland
- **WHEN** el almacenista de Wonderland abre «Pagos y despacho»
- **THEN** la sección «Envío comunitario» muestra el envío con el estado de cada taller

### Requirement: Pedidos incluidos en el despacho del envío comunitario
Al confirmar, el servidor SHALL despachar a la vez, con el transportista y la guía del envío, el pedido de cada taller con pago confirmado. Un pedido cancelado SHALL quedar fuera. Un pedido que todavía espera el pago SHALL bloquear el despacho. Cada pedido incluido SHALL estar entregado al turno. Solo los pedidos de los talleres participantes SHALL formar parte del envío; el pedido de un taller que envía aparte en el mismo pedido del comprador SHALL despacharse por separado.

#### Scenario: Todos entregaron
- **GIVEN** un envío comunitario de Wonderland y GUSMAR, ambos con pago confirmado y entregados al turno, con las dos guías y la factura del turno adjuntas
- **WHEN** el almacén de turno confirma el despacho con la guía 123456
- **THEN** los pedidos de Wonderland y GUSMAR quedan Despachados con la guía 123456 y el envío queda despachado

#### Scenario: Un taller no entregó
- **GIVEN** un envío comunitario con GUSMAR pagado y sin entregar al turno
- **WHEN** el almacén de turno intenta confirmar el despacho
- **THEN** el sistema indica que falta la entrega de GUSMAR y no despacha ningún pedido

#### Scenario: Un taller canceló
- **GIVEN** un envío comunitario en el que el pedido de Wonderland se canceló y GUSMAR entregó al turno
- **WHEN** el almacén de turno confirma el despacho
- **THEN** solo el pedido de GUSMAR queda Despachado

#### Scenario: Envío mixto
- **GIVEN** un pedido con Wonderland y GUSMAR en el envío comunitario y Rossy, que envía aparte
- **WHEN** Rossy abre su pedido en Pagos y despacho
- **THEN** lo despacha por separado con sus tres documentos, y su pedido no aparece en el envío comunitario del almacén de turno
