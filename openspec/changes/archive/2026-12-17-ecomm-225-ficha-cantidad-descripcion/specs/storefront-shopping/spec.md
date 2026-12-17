## MODIFIED Requirements

### Requirement: Disponibilidad al momento en la ficha
La ficha del producto SHALL mostrar la disponibilidad de cada variante consultada al abrirla, aunque el resto del producto venga de la caché, incluido el número de pares que se pueden comprar. El contador de cantidad SHALL limitarse a esos pares menos los que el comprador ya tiene en su carrito. Si el carrito ya tiene todos, «Agregar al carrito» SHALL quedar bloqueado con una explicación. Si al agregar quedaban menos pares de los pedidos, la tienda SHALL decir cuántos se agregaron. Si no quedaba ninguno, SHALL explicarlo en su idioma. En ambos casos SHALL recargar la disponibilidad.

#### Scenario: Último par reservado por otro comprador
- **GIVEN** una variante con su último par reservado por otro pedido
- **WHEN** el cliente abre la ficha
- **THEN** esa talla y color aparecen agotados y no se pueden agregar

#### Scenario: Un solo par disponible
- **GIVEN** una combinación con un solo par del número 32
- **WHEN** el cliente la elige
- **THEN** la ficha dice «Queda 1 par» y el contador no pasa de 1

#### Scenario: El par ya está en el carrito
- **GIVEN** el único par de una combinación ya está en el carrito del cliente
- **WHEN** el cliente vuelve a elegir esa combinación
- **THEN** «Agregar al carrito» queda bloqueado y la ficha explica que el carrito ya tiene el único par

#### Scenario: Quedaban menos pares de los pedidos
- **GIVEN** el cliente pide 3 pares y, mientras tanto, otro comprador reservó 2 de los 3 que había
- **WHEN** pulsa «Agregar al carrito»
- **THEN** el aviso dice «Solo quedaba 1 par» y que lo agregó al carrito

## ADDED Requirements

### Requirement: Descripción de la ficha con altura máxima
La descripción de la ficha del producto SHALL tener una altura máxima. Si no cabe, SHALL desplazarse en vertical dentro de su área, SHALL poder alcanzarse con el teclado y SHALL mostrar una señal de que hay más texto.

#### Scenario: Descripción larga
- **GIVEN** un producto con una descripción más alta que el área
- **WHEN** el cliente abre la ficha
- **THEN** las opciones y el botón de compra siguen a la misma altura, y la descripción se desplaza dentro de su área
