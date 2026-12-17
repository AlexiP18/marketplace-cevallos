## Context

Los productos tienen hasta cuatro características (talla, color, capellada y suela) y hasta 25 tallas. Medido en la API local: pedir las variantes y existencias de 24 productos con la búsqueda tarda de 1,1 a 1,5 s; solo los pares por producto, de 0,4 a 0,5 s; las variantes de un producto, de 0,1 a 0,2 s.

## Decisions

- Las variantes se piden al abrir el panel (`getQuickAddProduct`, acción de servidor con `useQuery` y `enabled: open`), con los mismos datos que la ficha: producto en caché y existencias al momento (`withLiveStock`). Así la búsqueda no espera esa consulta.
- Panel y no selectores dentro de la tarjeta: con cuatro características y hasta 25 tallas, la tarjeta de un celular (unos 170 px) crecería varias filas y desalinearía la grilla. El panel es `Popover` de Base UI: el foco entra, Escape lo cierra y vuelve al botón.
- Las características con una sola opción quedan elegidas; las demás son radios reales (`ProductOptionChips`), con las opciones sin existencias tachadas y deshabilitadas según `getSelectableOptionIds`, como en la ficha.
- Cantidad 1. El tope descuenta lo que ya está en el carrito (`orderLimit`) y el servidor valida al agregar; «limitado», «agotado» y «sin sesión» se tratan como en la ficha.
- El botón usa un estado propio y no `useTransition`: la acción actualiza el carrito con `updateTag` y la transición seguía pendiente mientras la página se volvía a renderizar, con el par ya agregado. Mientras agrega, el botón queda igual y anuncia `aria-busy`.
- «Quedan N pares» en la tarjeta: una consulta por lista (`getProductCardStock`, filtro `id in`), sin caché y sin `await` en el servidor. La tarjeta la lee con `use()` dentro de `Suspense` y mientras tanto muestra la disponibilidad del buscador. El umbral es el de la ficha: 5 pares.
- El nombre es el enlace extendido a la ficha; «Elegir talla», el taller, guardar y WhatsApp quedan encima.

## Risks / Trade-offs

- Cada lista suma una consulta de 0,4 a 0,5 s, que no frena la página porque se transmite aparte.
- La ficha sigue siendo el lugar para la guía de tallas y la cantidad; el panel enlaza a ella con la combinación elegida.
