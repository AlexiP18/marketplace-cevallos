## ADDED Requirements

### Requirement: Compra solo para clientes registrados
Solo un cliente con sesión iniciada SHALL poder agregar productos al carrito desde la tienda, completar el checkout y pagar. Vendure SHALL rechazar la compra como invitado. Sin sesión, la tienda SHALL mostrar un aviso para iniciar sesión o registrarse que regrese a la misma página, sin modificar el carrito.

#### Scenario: Agregar al carrito sin sesión
- **GIVEN** un visitante sin sesión en la ficha de un producto o en el catálogo mayorista
- **WHEN** intenta agregar un producto al carrito
- **THEN** ve el aviso para iniciar sesión o crear una cuenta y el carrito no cambia

#### Scenario: Volver después de iniciar sesión
- **GIVEN** un visitante que abrió el aviso desde la ficha de un producto
- **WHEN** inicia sesión desde el aviso
- **THEN** vuelve a esa ficha con las opciones elegidas y puede agregar el producto al carrito

#### Scenario: Compra como invitado por API
- **GIVEN** un carrito sin sesión
- **WHEN** se intenta asignar un cliente con nombre y correo o pasar al pago
- **THEN** Vendure rechaza la operación y el pedido no reserva stock
