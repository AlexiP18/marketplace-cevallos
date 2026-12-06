---
type: minor
areas:
  - seller
---

## Intent

ECOMM-195: el paso 1 del registro de talleres («Datos del Negocio/Taller») pide, dentro de «Dirección Física Local o Taller», el enlace de Google Maps del local. Es opcional y se muestra en la página del taller.

## Invariants

- El campo es opcional; vacío no bloquea el registro.
- Solo se aceptan enlaces https de Google Maps (google.com/maps, maps.google.com o maps.app.goo.gl), con las mismas reglas que el servidor (`isGoogleMapsUrl`).
- El servidor vuelve a validar el enlace; el formulario no reemplaza esa validación.

## Integration guidance

- Campo `addressMaps` en `createSellerSchema` (clave de error `vAddressMaps`) y en `STEP_FIELDS[1]`; se envía como `socialLinks.googleMaps` en `registerSellerAccount`.
- `safeGoogleMapsUrl` vive ahora en `features/seller/workshops/google-maps.ts`, sin dependencias; `workshops/contact.ts` la reexporta.
- Claves nuevas en `features/seller/messages/{es,en,de}.json`: `addressMapsLabel`, `addressMapsPlaceholder`, `addressMapsHelp`, `vAddressMaps`.
- Un error del servidor que mencione Google Maps marca el campo (`serverErrorField`).

## Verification

- `tests/seller/registration-ecomm195.test.mjs` y `tests/seller/registration.test.mjs`.
- En el navegador: pegar un enlace válido avanza al paso 2; uno de otro sitio muestra el error bajo el campo.
