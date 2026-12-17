## MODIFIED Requirements

### Requirement: Carrusel de talleres en el inicio
El inicio SHALL mostrar los talleres activos en un anillo 3D que gira una tarjeta a la vez. Cada tarjeta SHALL mostrar el logo (o las iniciales), el nombre y la cantidad de productos, y la tarjeta del frente SHALL abrir su taller al pulsarla. El anillo SHALL girar con botones, con las flechas del teclado, arrastrando o pulsando una tarjeta lateral, en 450 ms como máximo, y MUST NOT avanzar solo. Solo la tarjeta del frente SHALL ser enfocable y leída por los lectores de pantalla, y con movimiento reducido el cambio SHALL ser inmediato.

#### Scenario: Recorrido continuo
- **GIVEN** cinco talleres activos con productos
- **WHEN** el comprador pulsa «Taller siguiente»
- **THEN** la siguiente tarjeta pasa al frente, muestra su cantidad de productos, por ejemplo «5 productos» para Nike, y la línea de estado anuncia la posición

#### Scenario: Pulsar una copia
- **WHEN** el comprador pulsa una tarjeta lateral
- **THEN** esa tarjeta gira al frente sin abrir el taller, y al pulsarla de nuevo se abre su página

#### Scenario: Pausa y teclado
- **WHEN** el comprador enfoca el anillo y usa las flechas
- **THEN** el anillo gira una tarjeta por pulsación, no avanza solo y el tabulador solo alcanza el enlace de la tarjeta del frente

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador gira el anillo
- **THEN** la tarjeta cambia de inmediato, sin giro animado ni desenfoque

#### Scenario: Sin botón de pausa
- **WHEN** el comprador abre el inicio
- **THEN** el carrusel no muestra un botón de pausa

## ADDED Requirements

### Requirement: Trabaja con nosotros en el inicio
El inicio SHALL mostrar la sección «Trabaja con nosotros» con los pasos del registro de un taller en el orden del formulario: confirmar Cevallos, negocio, tributación SRI, administrador, pagos y bancos, y revisión. La sección SHALL terminar con un enlace a `/seller-registration`, y los lectores de pantalla SHALL recibir los pasos como una lista.

#### Scenario: Registrarse desde la sección
- **WHEN** el comprador pulsa «Registrar mi taller» al final de la sección
- **THEN** se abre el registro de taller

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre la sección
- **THEN** anuncia los seis pasos en orden, con su número, título y descripción

### Requirement: Pasos que suben al desplazar
Al desplazar la página por «Trabaja con nosotros», los pasos SHALL subir uno a uno y apilarse siguiendo el desplazamiento, y la animación SHALL detenerse cuando la página deja de moverse. Ninguna animación SHALL repetirse en bucle. Con movimiento reducido, los pasos SHALL mostrarse como tarjetas fijas.

#### Scenario: Recorrer los pasos
- **WHEN** el comprador desplaza la página por la sección
- **THEN** los seis pasos suben uno a uno, se apilan y la animación se detiene cuando deja de desplazar

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador abre el inicio
- **THEN** los seis pasos aparecen como tarjetas fijas, sin animación
