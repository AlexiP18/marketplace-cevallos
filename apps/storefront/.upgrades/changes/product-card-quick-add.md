---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-233 completa el «Product Card» de ECOMM-231: la tarjeta tiene el botón «Elegir talla», que abre un panel para elegir la combinación y agregarla al carrito, y avisa «Quedan N pares» cuando el producto tiene 5 pares o menos en total.

## Invariants

- Las variantes se piden al abrir el panel, con los mismos datos que la ficha (producto en caché y existencias al momento). El servidor valida las existencias al agregar.
- Los pares por producto se piden una vez por lista, sin caché y sin `await` en el servidor: la tarjeta los lee dentro de `Suspense` y mientras tanto muestra la disponibilidad del buscador.
- El umbral de pocas unidades es el de la ficha (5 pares, `orderLimit`).
- Sin sesión, el panel se cierra y pide iniciar sesión; el carrito no cambia.
- Mientras agrega, el botón queda igual y anuncia `aria-busy`; no se usa `useTransition`.

## Integration guidance

- `getProductData(slug, currencyCode, locale)` y `getLiveStock(slug)` pasaron de `features/products/routes/page.tsx` a `features/products/product-data.ts`; `getProductData` recibe el idioma como argumento.
- `ProductCard` recibe `stock?: Promise<Record<string, number>>`, creada con `getProductCardStock(productIds)`. `ProductGrid` y `ProductCarousel` ya la pasan.
- `ProductCardStock` cambió de `inStock: boolean` a `status: 'in-stock' | 'low-stock' | 'out-of-stock'`. Nuevo `ProductOptionChips` en `components/ui/product-card.tsx`.
- El enlace extendido a la ficha está en el nombre (`data-card-link`); `Product.viewDetails` ya no se usa en la tarjeta.
- Textos nuevos en `Product`: `chooseSize`, `quickAddHint`, `quickAddLoading`, `quickAddLoadError`, `retry`, `optionSoldOut`, `chooseGroup` y `quickAddDetails`.

## Verification

- `tests/products/product-card-quick-add-ecomm233.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador, contra una copia de la base: agregar con y sin sesión, el tope de pares, el teclado y los anchos de 382 a 1280 px.
