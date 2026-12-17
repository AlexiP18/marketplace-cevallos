## MODIFIED Requirements

### Requirement: Carrusel de talleres en el inicio
El inicio SHALL mostrar los talleres activos en un carrusel continuo. Cada tarjeta SHALL mostrar el logo (o las iniciales), el nombre y la cantidad de productos, y toda tarjeta visible SHALL abrir su taller al pulsarla. El carrusel SHALL pausarse con el mouse encima, al enfocar una tarjeta o al mantenerla pulsada, MUST NOT mostrar un botón de pausa, MUST NOT repetir tarjetas para el teclado ni los lectores de pantalla, y SHALL quedar sin animación con movimiento reducido.

#### Scenario: Recorrido continuo
- **GIVEN** cinco talleres activos con productos
- **WHEN** el comprador abre el inicio
- **THEN** las tarjetas avanzan sin saltos ni huecos y cada una indica sus productos, por ejemplo «5 productos» para Nike

#### Scenario: Pulsar una copia
- **WHEN** la tarjeta visible de Nike es una copia de la vuelta y el comprador la pulsa
- **THEN** se abre la página de Nike

#### Scenario: Pausa y teclado
- **WHEN** el comprador pone el mouse encima, mantiene pulsada una tarjeta o la enfoca con el teclado
- **THEN** el carrusel se detiene y cada taller se recorre una sola vez con el tabulador

#### Scenario: Sin botón de pausa
- **WHEN** el comprador abre el inicio
- **THEN** el carrusel no muestra un botón de pausa

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador abre el inicio
- **THEN** los talleres aparecen en una fila desplazable a mano, sin animación ni copias
