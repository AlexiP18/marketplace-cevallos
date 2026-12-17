---
type: minor
areas:
  - collections
  - seller
  - site
---

## Intent

ECOMM-244: los encabezados de categoría y de talleres muestran una galería que amplía la foto elegida, las tarjetas de `/workshops` se inclinan con el mouse, la cinta del inicio muestra una tarjeta por taller con su logo, su fondo y sus cifras, y «Trabaja con nosotros» ya no muestra antetítulo, título, descripción ni la cinta con ese texto.

## Invariants

- Sin dependencias nuevas: los componentes usan `motion`, ya instalado.
- Movimiento de 500 ms o menos y ninguno con «reducir movimiento». La inclinación solo responde al mouse.
- Cada foto de la galería se amplía con un botón y enlaza a su producto o taller.
- El mazo de pasos de «Trabaja con nosotros» y su enlace al registro no cambian. `StepStack` sigue aceptando `marquee`, ahora opcional.

## Integration guidance

- `FluidExpandingGrid` (`components/ui/fluid-expanding-grid.tsx`) recibe `items` con `media` de tipo `photo` o `logo`, `expandLabel` y `linkLabel` ya traducidos; muestra hasta tres. Sus reglas están en `components/ui/fluid-grid-layout.ts`.
- `TiltEffect` (`components/ui/tilt-effect.tsx`) envuelve cualquier tarjeta.
- `TickerLogo` suma `background`, `backgroundImage`, `detail`, `models` y `from`; `Wordmark` pasa a `TickerCard`.
- `getWorkshopStats(slug, locale, currencyCode)` en `features/seller/workshops/data.ts`.
- `CollectionHeroData.samples` suma `price` y `currencyCode`.
- Textos nuevos: `Collection.hero.gallery`, `Collection.hero.expand`, `Collection.hero.view`, `Workshops.hero.expand`, `Workshops.hero.view`, `Home.tickerModels` y `Home.tickerFrom`. Se quitan `Home.joinUs.eyebrow`, `Home.joinUs.intro` y `Home.joinUs.marquee`.
- `PageHero` pasa a esquinas de 2 rem.

## Verification

- En el navegador: ampliar fotos con mouse y teclado, enlaces de la galería, inclinación con mouse y con «reducir movimiento», tarjetas de la cinta y «Trabaja con nosotros» sin título a la vista.
- Pruebas `tests/site/ecomm244.test.mjs`, suite de la tienda, tipos, ESLint y `npm run upgrade:validate`.
