## ADDED Requirements

### Requirement: Disponibilidad al momento en la ficha
La ficha del producto SHALL mostrar la disponibilidad de cada variante consultada al abrirla, aunque el resto del producto venga de la caché. Si al agregar al carrito ya no quedan pares, la tienda SHALL explicarlo en su idioma y SHALL recargar la disponibilidad.

#### Scenario: Último par reservado por otro comprador
- **GIVEN** una variante con su último par reservado por otro pedido
- **WHEN** el cliente abre la ficha
- **THEN** esa talla y color aparecen agotados y no se pueden agregar
