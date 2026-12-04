## ADDED Requirements

### Requirement: Aviso en vivo del strike al GAD Cevallos
Cuando un taller registra un strike a un cliente, el GAD Cevallos (superadministrador) SHALL ver en el dashboard, sin recargar, un modal con el cliente, el taller, el pedido, el motivo y la fecha, y un enlace a Reputación. Al entrar al dashboard, una vez por inicio de sesión, el modal SHALL recordar también los casos abiertos. Solo el superadministrador SHALL consultar estos avisos.

#### Scenario: Strike con el dashboard abierto
- **GIVEN** el GAD Cevallos con el dashboard abierto
- **WHEN** el taller Wonderland registra un strike a Ana por el pedido K1PYE98JWDAS6F66
- **THEN** en menos de 30 segundos ve el modal «Nuevo strike a un cliente» con Ana, Wonderland, el pedido y el motivo

### Requirement: Aviso del strike al cliente con apelación
El cliente con sesión SHALL ver en la tienda un modal con el taller, el pedido, el motivo, cuántos strikes tiene y cuántos le quedan antes del bloqueo, y la opción «Apelar este strike», que abre el reclamo «El strike del taller es injusto» con el pedido ya elegido. Cada strike SHALL avisarse una vez por navegador y cuenta; un strike anulado o resuelto no SHALL avisarse.

#### Scenario: Cliente que apela
- **GIVEN** Ana con sesión en la tienda
- **WHEN** Wonderland le registra su primer strike
- **THEN** en menos de un minuto ve «Recibiste un strike», «Tienes 1 de 3 strikes vigentes. Te quedan 2 antes del bloqueo de tu cuenta.» y «Apelar este strike»
- **AND** al pulsarlo se abre el reclamo con el pedido y el motivo «El strike del taller es injusto»
