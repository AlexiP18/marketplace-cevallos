## MODIFIED Requirements

### Requirement: Tarjeta de producto con disponibilidad y botón principal
Las tarjetas de producto de la tienda SHALL mostrar la foto en proporción 4:3, el taller dueño como enlace a su página, el nombre en dos líneas como máximo, el precio, la disponibilidad con ícono y texto, y el botón «Elegir talla» a lo ancho. El nombre SHALL ser el enlace a la ficha y SHALL abrirla también desde la foto. Con 5 pares o menos en total, la disponibilidad SHALL decir cuántos quedan. La tarjeta no SHALL mostrar calificaciones ni datos que la tienda no tenga.

#### Scenario: Producto disponible
- **GIVEN** un modelo con más de 5 pares a la venta
- **WHEN** el comprador ve su tarjeta en la búsqueda
- **THEN** la tarjeta muestra «Disponible» con un ícono de visto, el nombre lleva a su ficha y el botón «Elegir talla» abre el panel

#### Scenario: Producto agotado
- **GIVEN** un modelo sin existencias
- **WHEN** el comprador ve su tarjeta
- **THEN** la tarjeta muestra «Agotado» con un ícono, el botón «Agotado» está deshabilitado y el nombre sigue llevando a la ficha

#### Scenario: Pocas unidades
- **GIVEN** un modelo con 3 pares a la venta entre todas sus variantes
- **WHEN** el comprador ve su tarjeta
- **THEN** la tarjeta muestra «Quedan 3 pares» con un ícono de advertencia

## ADDED Requirements

### Requirement: Elegir talla y agregar al carrito desde la tarjeta
El botón «Elegir talla» SHALL abrir un panel con las características que cambian entre las variantes del producto, como grupos de opciones, el precio de la combinación y el botón «Agregar al carrito». Las opciones sin existencias compatibles SHALL verse tachadas y no poder elegirse. El panel SHALL decir cuántos pares quedan de la combinación elegida, descontando los del carrito, y agregar un par validado por el servidor.

#### Scenario: Agregar un par
- **GIVEN** un comprador con sesión y un modelo con la talla 22 disponible
- **WHEN** elige la talla 22 en el panel y pulsa «Agregar al carrito»
- **THEN** el par se agrega, el contador del carrito sube y el botón dice «Agregado al carrito»

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión pulsa «Agregar al carrito» en el panel
- **THEN** el panel se cierra y se le pide iniciar sesión o registrarse, sin tocar el carrito

#### Scenario: Ya tiene todos los pares
- **GIVEN** el carrito ya tiene los 3 pares que quedan de una combinación
- **WHEN** el comprador elige esa combinación en el panel
- **THEN** el panel lo explica y el botón queda deshabilitado
