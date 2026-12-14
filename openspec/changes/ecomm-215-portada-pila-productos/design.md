## Context

El componente de referencia ocupa la pantalla completa, usa cinco fotos fijas y escucha la rueda del ratón en toda la ventana.

## Goals / Non-Goals

- Meta: el mismo efecto dentro de la portada, con productos reales.
- Fuera de alcance: cambiar qué productos se destacan.

## Decisions

- **La rueda no cambia de producto.** Escucharla en la ventana movería la pila mientras se recorre la portada, y capturarla sobre la pila frenaría la página.
- **Arrastre según el puntero.** Vertical con el ratón, como en el diseño; horizontal con el dedo, porque el gesto vertical es el de desplazar la página.
- **Datos fuera de la tarjeta.** El diseño solo muestra fotos. El nombre, el precio y las acciones van al lado y se leen sin depender de la pila, que queda oculta para un lector de pantalla.
- **Velo en lugar de transparencia.** Con fotos de fondo blanco, las tarjetas transparentes se mezclaban entre sí.
- **Sin animación continua.** La indicación de arrastre es un texto fijo.

## Risks / Trade-offs

- Se ve un producto a la vez en lugar de cuatro. Los puntos y «Ver todo el calzado» dan acceso al resto.
