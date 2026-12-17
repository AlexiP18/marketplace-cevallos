## ADDED Requirements

### Requirement: Tarjeta de producto con disponibilidad y botón principal
Las tarjetas de producto de la tienda SHALL mostrar la foto en proporción 4:3, el taller dueño como enlace a su página, el nombre en dos líneas como máximo, el precio, la disponibilidad con ícono y texto, y un botón a lo ancho que lleve a la ficha del producto. El botón SHALL nombrar el producto para los lectores de pantalla y SHALL abrir la ficha también desde la foto y el nombre. La tarjeta no SHALL mostrar calificaciones ni datos que el buscador no entregue.

#### Scenario: Producto disponible
- **GIVEN** un modelo con existencias en el índice de búsqueda
- **WHEN** el comprador ve su tarjeta en la búsqueda
- **THEN** la tarjeta muestra «Disponible» con un ícono de visto y el botón «Ver tallas y detalles» lleva a su ficha

#### Scenario: Producto agotado
- **GIVEN** un modelo sin existencias en el índice de búsqueda
- **WHEN** el comprador ve su tarjeta
- **THEN** la tarjeta muestra «Agotado» con un ícono y sigue llevando a la ficha

### Requirement: Borde degradado al pasar el cursor
Al pasar el cursor o enfocar una tarjeta de producto, SHALL aparecer un borde con un degradado de colores y un resplandor detrás de la tarjeta. La transición no SHALL superar 500 ms ni repetirse en bucle, y con movimiento reducido el borde SHALL aparecer sin transición.

#### Scenario: Cursor sobre la tarjeta
- **WHEN** el comprador pasa el cursor sobre una tarjeta
- **THEN** aparece el borde degradado y se retira al salir

#### Scenario: Foco con teclado
- **WHEN** el comprador llega con Tab al botón de la tarjeta
- **THEN** la tarjeta muestra el borde degradado y el contorno de foco
