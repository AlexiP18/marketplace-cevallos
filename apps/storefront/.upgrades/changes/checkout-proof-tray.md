---
type: minor
areas:
  - checkout
  - catalog
---

## Intent

ECOMM-229: el comprobante del paso de pago se carga en una bandeja con zona para soltar, avance, compresión, reintento y botón para retirar. El carrito vacío y la pila de avisos vacía tienen ilustración, la tienda avisa cuando no hay conexión y la página del taller muestra una vitrina con sus modelos al azar.

## Invariants

- Las reglas de tipo y tamaño del comprobante (`proof-rules.mjs`) no cambian.
- Comprimir no deshabilita el botón para buscar el archivo: usa `aria-busy`.
- Ninguna ilustración se anima en bucle; con movimiento reducido no se animan.
- La vitrina sale de la caché del servidor y el orden se decide en el navegador; con menos de 2 modelos con foto no aparece.

## Integration guidance

- Componentes genéricos nuevos: `components/ui/unplugged.tsx`, `empty-bag.tsx`, `bell-quiet.tsx` y `product-hover-showcase.tsx`; reciben textos por props.
- `CardPile` acepta `emptyArt` para reemplazar la marca del estado vacío.
- `features/shopping/offline-notice.tsx` se monta una vez en `site/locale-layout.tsx`.
- `lib/shuffle.ts` reemplaza el barajado local de `site/home/hero-wheel.tsx`.
- Textos nuevos: `Catalog.proofDropHere`, `proofBrowse`, `proofDropRelease`, `proofTray`, `proofProgress`, `proofReading`, `proofReady`, `proofRetry`, `cartEmptyTitle`, `cartEmptyImage`; `BuyerNotices.quietBell`; `OfflineNotice.*`; `Workshops.showcaseRegion`, `showcaseTabs`, `showcaseView`, `showcaseModel`, `showcaseFrom`.

## Verification

- `tests/seller/workshop-checkout-ecomm229.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: una foto pesada se comprime en la bandeja, un GIF se rechaza, el aviso aparece al cortar la red y se retira al volver, y la vitrina cambia de orden al recargar.
