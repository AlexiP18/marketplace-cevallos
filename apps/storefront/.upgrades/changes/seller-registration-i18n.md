---
type: minor
areas:
  - seller
  - catalog
  - checkout
  - account
---

## Intent

Traducir a español, inglés y alemán el registro de vendedores y los textos que seguían fijos (métodos de pago, estados de carga, etiquetas accesibles y la cadencia de actualización del catálogo), dividir los archivos más grandes y fijar el contrato tipado de `calzarteCatalog`.

## Invariants

- `validateEcuadorianRuc` conserva sus decisiones; ahora devuelve códigos de error traducibles. El backend sigue siendo la autoridad de validación.
- Los valores de talla, material y suela del catálogo son filtros enviados al backend y no se traducen.
- La consulta `CalzarteCatalog` selecciona campos explícitos: el esquema de la API ya no acepta `calzarteCatalog` como escalar JSON.
- El registro mantiene sus cuatro pasos, los mismos campos y el mismo payload `RegisterSellerInput`.

## Integration guidance

El registro vive en `features/seller/registration/` (`ruc.ts`, `schema.ts` y un componente por paso) y sus textos en el espacio `SellerRegistration` de `seller/messages`. El esquema se crea con `createSellerSchema(t)` para seguir el idioma activo. Al añadir un campo, agrega su clave en es, en y de; `tests/seller/registration.test.mjs` lo exige. `catalog/store.tsx` delega en `catalog/components/`. `tests/i18n/hardcoded-text.test.mjs` impide aumentar el texto fijo por archivo; tras traducir uno, regenera la línea base con `UPDATE_I18N_BASELINE=1 npm test`. Despliega la API y la tienda juntas por el cambio de `calzarteCatalog`.

## Verification

Ejecutar upgrade:validate, pruebas, lint y tipos. Abrir /es, /en y /de de seller-registration y storefront/catalogo, avanzar los cuatro pasos del registro con datos válidos e inválidos, y comprobar que el catálogo lista variantes de la API.
