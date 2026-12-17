## ADDED Requirements

### Requirement: Productos destacados en pila
Con tres o más productos destacados, la portada SHALL mostrarlos como una pila vertical con uno al frente, y junto a ella su taller, nombre, precio, enlace al detalle, favorito y WhatsApp si el taller lo tiene. El producto del frente SHALL poder cambiarse arrastrando la foto, con botones y con el teclado. La pila no SHALL cambiar sola ni impedir el desplazamiento de la página, y con movimiento reducido SHALL cambiar sin animación.

#### Scenario: Siguiente producto
- **GIVEN** la portada con 12 productos destacados y el primero al frente
- **WHEN** una persona pulsa «Producto siguiente»
- **THEN** ve la foto, el nombre y el precio del segundo
- **AND** un lector de pantalla anuncia «Producto 2 de 12» con su nombre

#### Scenario: Desplazar la página sobre la pila
- **GIVEN** el cursor o el dedo sobre la pila
- **WHEN** la persona se desplaza hacia abajo en la página
- **THEN** la página avanza y el producto del frente sigue siendo el mismo

#### Scenario: Arrastrar no abre el producto
- **WHEN** la persona arrastra la foto y la suelta
- **THEN** cambia el producto del frente y la página no navega

#### Scenario: Pocos productos
- **GIVEN** una tienda con dos productos destacados
- **WHEN** se abre la portada
- **THEN** los dos se ven lado a lado, sin pila
