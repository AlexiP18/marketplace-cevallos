## Why
ECOMM-110: https://linear.app/joel-penaloza/issue/ECOMM-110

Desde el 22/11 a las 01:09, `/es` responde 502 en producción porque nginx rechaza una cabecera `Link` de 21 KB («upstream sent too big header»).

El middleware de `next-intl` añade las cabeceras `hreflang`, Next las guarda en la caché de la página y las vuelve a añadir en cada regeneración. `es.meta` acumuló 72 copias.

## What Changes
- `alternateLinks: false` en `routing.ts`: el middleware deja de añadir las cabeceras `Link` de idiomas.
- La portada declara `alternates.languages` en sus metadatos. Antes solo tenía `canonical` y dependía de las cabeceras del middleware.
- Prueba `tests/i18n/alternate-links.test.mjs`.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
Ninguna: ninguna capacidad especifica cómo se publican los idiomas alternativos, así que se usa `skip_specs: true`. La tienda conserva los mismos idiomas alternativos, ahora en `<link rel="alternate">` del HTML en lugar de cabeceras HTTP.

## Impact
- **Tienda:** `platform/i18n/routing.ts` y `site/home/retail-page.tsx`.
- **Despliegue:** recompila la tienda y empieza con una caché limpia.
