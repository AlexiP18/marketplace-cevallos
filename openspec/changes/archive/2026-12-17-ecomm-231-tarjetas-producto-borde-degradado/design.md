## Context

ECOMM-231 adapta «Product Card» (chatcn) y «Background Gradient» (Aceternity) a la tarjeta de producto de la tienda, sin framer-motion ni las variables `--chatcn-*`: usa los colores del tema.

## Decisions

- Solo datos que el buscador ya entrega. La disponibilidad sale de `inStock` del índice (`DefaultSearchPlugin` con `indexStockStatus: true`); el esquema de tipos de la tienda no trae el campo, así que un valor ausente cuenta como disponible. No hay calificación, comparar ni selector de tallas: la talla se elige en la ficha.
- El botón «Ver tallas y detalles» es el único enlace a la ficha y se extiende sobre la tarjeta con `after:absolute after:inset-0`; su nombre accesible incluye el del producto. El taller, guardar y WhatsApp quedan encima (`z-[1]`, `.save-product` con `z-index: 2`) y siguen siendo controles propios. El foco se dibuja sobre el contorno de la tarjeta.
- El degradado es CSS en `.background-gradient`: un aro de 3 px y un resplandor difuso detrás. Aparece en 300 ms y el degradado se desplaza una vez en 450 ms; no hay bucle. Con movimiento reducido aparece sin transición.

## Risks / Trade-offs

- En tarjetas angostas (382 px, dos columnas) los textos de los botones ocupan dos líneas; los botones mantienen 44 px de alto mínimo.
- El resplandor sobresale unos píxeles fuera de la tarjeta; en el carrusel queda recortado por su contenedor.
