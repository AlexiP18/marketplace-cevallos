---
type: minor
areas:
  - seller
  - checkout
  - catalog
---

## Intent

ECOMM-192: el registro de talleres guía mejor, y el comprobante admite fotos pesadas.
- El identificador URL sigue al nombre comercial al escribirlo, editarlo en medio, pegarlo o borrarlo.
- Con errores al enviar el registro, un aviso arriba a la derecha lista los campos que fallan y la pantalla va al primero.
- «Demasiados intentos» dice cuántos minutos faltan; el botón muestra la cuenta regresiva y los datos se conservan.
- El comprobante admite un solo archivo. Una foto o captura de más de 300 KB se comprime en el navegador antes de enviarla.

## Invariants

- Un identificador escrito a mano no se pisa al cambiar el nombre; al vaciarlo vuelve a seguir al nombre (`followBusinessName` en `features/seller/registration/slug.ts`).
- Los errores del registro se ordenan por paso y por posición (`orderedErrors` en `registration/form-errors.ts`). El foco se da solo en el paso visible, con el campo centrado para que la cabecera fija no lo tape.
- La espera del límite sale de `extensions.retryAfterSeconds` de la API; sin ese dato, de los minutos del mensaje. Mientras dura, Enter tampoco envía.
- El servidor sigue validando el comprobante con su tope (unos 512 KB). La imagen comprimida queda en 300 KB o menos y un PDF mantiene 512 KB.

## Integration guidance

- `FormControl` (`components/ui/form.tsx`) marca cada control con `data-field` igual al nombre del campo; sirve para llevar la pantalla a un campo por su nombre.
- `registerSellerAction` devuelve `retryAfterSeconds` cuando el límite de intentos rechaza el registro.
- `proofFilePlan`, `fitWithin` y `kilobytes` en `features/catalog/proof-rules.mjs`; la compresión con canvas, en `features/catalog/proof-compress.ts`.
- Claves nuevas:
  - `SellerRegistration`: `errorToastTitle`, `errorToastMore`, `secondaryFieldLabel`, `rateLimitTitle`, `rateLimitWait`, `rateLimitUnknown`, `rateLimitReady` y `retryIn`;
  - `Catalog`: `proofSingleFile`, `proofPdfTooLarge`, `proofImageTooLarge`, `proofCompressError`, `proofCompressing`, `proofFileHint` y `proofCompressed`.
- Textos cambiados: `SellerRegistration.slugHelp` y `Catalog.proofTypeError`.

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- En el navegador: editar el nombre comercial en medio y borrarlo, enviar el registro con un error en el paso 2, y adjuntar una foto de más de 1 MB en el comprobante.
