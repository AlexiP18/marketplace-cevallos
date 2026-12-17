---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-227: la portada abre con una rueda de fotos de calzado del catálogo, barajada en cada carga, con nombre, precio y enlace a la ficha. Bajo el hero, una cinta con los talleres; «¿Qué calzado buscas?» pasa a un acordeón de categorías con foto, modelos y precio más bajo.

## Invariants

- La rueda no bloquea el desplazamiento de la página y tiene un botón de pausa. Con movimiento reducido no gira sola.
- El grupo de modelos sale de la caché del servidor; el orden se decide en el navegador.
- Una categoría sin modelos no aparece en el acordeón.

## Integration guidance

- `components/ui/photo-wheel.tsx`, `components/ui/interactive-image-accordion.tsx` y `components/ui/wordmark-ticker.tsx` son genéricos: reciben datos y textos por props.
- `getHeroWheelProducts` (`features/products/featured-products.tsx`) reemplaza a `FeaturedProductSpotlight`, que se quitó con los estilos `.marketplace-hero`, `.product-spotlight` y `.category-choice`.
- Sin dependencias nuevas: la rueda usa `requestAnimationFrame` y la Web Animations API en lugar de GSAP; la cinta usa `motion`, ya instalado.
- Textos nuevos: `Hero.wheelLabel`, `wheelPause`, `wheelPlay`, `wheelFrom`; `Home.categoriesDescription`, `categoriesAction`, `categoryModels`, `categoryFrom`, `tickerTitle`, `tickerPause`, `tickerPlay`.

## Verification

- `tests/site/home-ecomm227.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: el orden de la rueda cambia al recargar, la rueda del ratón desplaza la página, y la pausa detiene el giro.
