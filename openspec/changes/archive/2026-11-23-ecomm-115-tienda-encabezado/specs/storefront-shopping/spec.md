## MODIFIED Requirements

### Requirement: Feedback accesible y voluntario
Las interacciones SHALL ofrecer confirmación visual, foco visible y etiquetas comprensibles. Las animaciones SHALL respetar movimiento reducido. Los sonidos SHALL estar activados inicialmente, apagarse solo por elección del comprador y no reemplazar ni bloquear mensajes o acciones si falla el audio.

#### Scenario: Añadir un par con sonido desactivado
- **GIVEN** el comprador desactivó los sonidos
- **WHEN** el backend confirma que un par se añadió al carrito
- **THEN** se muestra la confirmación visual sin reproducir audio

#### Scenario: Primera visita
- **WHEN** un comprador abre la tienda por primera vez
- **THEN** el control de sonido aparece activado

### Requirement: Carrusel de talleres en el inicio
El inicio SHALL mostrar los talleres activos en un carrusel continuo. Cada tarjeta SHALL mostrar el logo (o las iniciales), el nombre y la cantidad de productos, y toda tarjeta visible SHALL abrir su taller al pulsarla. El carrusel SHALL pausarse con el mouse encima, al enfocar una tarjeta o con un botón, MUST NOT repetir tarjetas para el teclado ni los lectores de pantalla, y SHALL quedar sin animación con movimiento reducido.

#### Scenario: Recorrido continuo
- **GIVEN** cinco talleres activos con productos
- **WHEN** el comprador abre el inicio
- **THEN** las tarjetas avanzan sin saltos ni huecos y cada una indica sus productos, por ejemplo «5 productos» para Nike

#### Scenario: Pulsar una copia
- **WHEN** la tarjeta visible de Nike es una copia de la vuelta y el comprador la pulsa
- **THEN** se abre la página de Nike

#### Scenario: Pausa y teclado
- **WHEN** el comprador pulsa el botón de pausa o enfoca una tarjeta con el teclado
- **THEN** el carrusel se detiene y cada taller se recorre una sola vez con el tabulador

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador abre el inicio
- **THEN** los talleres aparecen en una fila desplazable a mano, sin animación ni copias

### Requirement: Compra solo para clientes registrados
Solo un cliente con sesión iniciada SHALL poder agregar productos al carrito desde la tienda, completar el checkout y pagar. Vendure SHALL rechazar la compra como invitado. Sin sesión, o con una sesión vencida, la tienda SHALL mostrar un aviso para iniciar sesión o registrarse que regrese a la misma página, sin modificar el carrito ni mostrar una página de error.

#### Scenario: Agregar al carrito sin sesión
- **GIVEN** un visitante sin sesión en la ficha de un producto o en el catálogo mayorista
- **WHEN** intenta agregar un producto al carrito
- **THEN** ve el aviso para iniciar sesión o crear una cuenta y el carrito no cambia

#### Scenario: Sesión vencida
- **GIVEN** un visitante cuyo token de sesión venció
- **WHEN** pulsa «Agregar al carrito» en la ficha
- **THEN** ve el aviso para iniciar sesión, no «No pudimos mostrar esta página»

#### Scenario: Volver después de iniciar sesión
- **GIVEN** un visitante que abrió el aviso desde la ficha de un producto
- **WHEN** inicia sesión desde el aviso
- **THEN** vuelve a esa ficha con las opciones elegidas y puede agregar el producto al carrito

#### Scenario: Compra como invitado por API
- **GIVEN** un carrito sin sesión
- **WHEN** se intenta asignar un cliente con nombre y correo o pasar al pago
- **THEN** Vendure rechaza la operación y el pedido no reserva stock

## ADDED Requirements

### Requirement: Barra de menús con la sección activa
La barra de menús SHALL marcar la sección actual, también en sus subpáginas. Su resaltado al pasar el mouse SHALL dejar el texto legible. Los botones del encabezado (favoritos, carrito, cuenta, idioma, tema y sonido) SHALL tener un resaltado propio, distinto del de los menús. El logo SHALL ocupar poco alto, para que la fila del buscador no sea más alta que el buscador y sus botones.

#### Scenario: Sección activa
- **WHEN** el comprador abre la colección Hombre
- **THEN** «Hombre» aparece marcado como la sección actual

#### Scenario: Botones del encabezado
- **WHEN** el comprador pasa el mouse por el carrito y después por «Mujer»
- **THEN** el carrito se resalta con una pastilla ámbar y «Mujer» con el fondo tenue del menú

#### Scenario: Barra de menús al desplazarse
- **WHEN** el comprador baja por la página
- **THEN** la barra de menús se esconde detrás de la fila del buscador, sin mover el contenido
- **WHEN** vuelve a subir, o llega a la barra con el teclado
- **THEN** la barra reaparece

### Requirement: Favoritos, carrito y pedidos según la sesión
Los favoritos, el carrito lateral y «Mis pedidos» SHALL estar disponibles solo con sesión. Sin sesión, el corazón, los favoritos y el carrito SHALL mostrar un aviso para iniciar sesión, y «Mis pedidos» no SHALL mostrarse. Los favoritos y el carrito lateral SHALL mostrar la foto de cada modelo. Al agregar un producto, el contador del carrito SHALL actualizarse sin esperar la consulta periódica.

#### Scenario: Favoritos sin sesión
- **GIVEN** un visitante sin sesión
- **WHEN** pulsa el corazón de un producto o el ícono de favoritos
- **THEN** ve el aviso para iniciar sesión y no se guarda nada

#### Scenario: Carrito con fotos
- **GIVEN** un cliente con sesión que agregó un par desde la ficha
- **WHEN** abre el carrito lateral
- **THEN** el contador ya muestra el par y el carrito incluye la foto del producto
