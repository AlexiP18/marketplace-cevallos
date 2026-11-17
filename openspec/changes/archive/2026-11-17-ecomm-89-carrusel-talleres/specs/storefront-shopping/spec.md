## ADDED Requirements

### Requirement: Carrusel de talleres en el inicio
El inicio SHALL mostrar los talleres activos en un carrusel que avanza solo en ciclo continuo. Cada tarjeta SHALL mostrar el logo (o las iniciales), el nombre, la cantidad de productos publicados y el enlace al taller. El carrusel SHALL pausarse con el mouse encima, al enfocar una tarjeta o con un botón, MUST NOT repetir tarjetas para el teclado ni los lectores de pantalla, y SHALL quedar sin animación cuando el usuario pide reducir el movimiento.

#### Scenario: Recorrido continuo
- **GIVEN** cinco talleres activos con productos
- **WHEN** el comprador abre el inicio
- **THEN** las tarjetas avanzan sin saltos ni huecos y cada una indica sus productos, por ejemplo «5 productos» para Nike

#### Scenario: Pausa y teclado
- **WHEN** el comprador pulsa el botón de pausa o enfoca una tarjeta con el teclado
- **THEN** el carrusel se detiene y cada taller se recorre una sola vez con el tabulador

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador abre el inicio
- **THEN** los talleres aparecen en una fila desplazable a mano, sin animación ni copias
