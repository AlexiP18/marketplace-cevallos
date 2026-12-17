## Context

Los dos componentes pedidos vienen de 21st.dev con `framer-motion` y un resorte sin límite de duración, transiciones de 700 a 1000 ms y una cuadrícula de 2 × 2. La tienda ya usa `motion` (sucesor de `framer-motion`) y sus reglas piden movimiento de 500 ms o menos, «reducir movimiento», teclado y objetivos de 24 px.

## Goals / Non-Goals

**Goals:** el estilo y la interacción de los dos componentes en las páginas pedidas, con las reglas de la tienda.

**Non-Goals:** cambiar el anillo de talleres ni la página de cada taller; un conteo de modelos en el servidor.

## Decisions

- **Tres fotos, no cuatro.** Con cuatro, al ampliar una, la cuarta queda sin lugar y se encima con otra (lo mostró la verificación). Con tres siempre hay una fila de dos y otra de una. Las reglas (`fluid-grid-layout.ts`) son puras y probadas.
- **Botón y enlace por foto.** El botón amplía (con `aria-pressed`); el enlace circular de 44 px abre el producto o el taller. Así el teclado puede ampliar sin salir de la página.
- **`motion` en lugar de `framer-motion`.** Mismo `layout`, sin dependencia nueva. Transición de 350 ms `easeInOut`; con «reducir movimiento», duración 0.
- **Inclinación relativa al tamaño.** La posición del cursor se normaliza de -0,5 a 0,5, así no hace falta medir al cambiar el tamaño. Solo `pointerType === 'mouse'`; 6 grados como máximo.
- **Cifras por taller con la búsqueda.** `search(input: {workshop, take: 1, sort: {price: ASC}})` da `totalItems` (modelos) y el precio más bajo, con caché de minutos por taller. Si falla, la tarjeta sale sin cifras.
- **Título solo para lectores.** «Trabaja con nosotros» conserva su `h2` con `sr-only`; el título de la invitación final pasa a `h3`.

## Risks / Trade-offs

- Una consulta de búsqueda por taller al armar el inicio → con caché de minutos y en paralelo; con 16 talleres, 16 consultas por vencimiento de caché.
- Las fotos cubren el recuadro y pueden recortar los bordes de una foto muy ancha → el modelo queda centrado y el enlace lleva a la ficha completa.
