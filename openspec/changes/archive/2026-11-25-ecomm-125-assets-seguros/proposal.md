## Why
ECOMM-125: https://linear.app/joel-penaloza/issue/ECOMM-125

Auditoría externa, hallazgo S2, verificado: Vendure aceptaba `image/*` (SVG incluido) y lo guardaba tal cual. nginx sirve `/assets` en el mismo host que `/dashboard`, y el dashboard guarda su token en `localStorage`. Un SVG con script, abierto como documento, podía leer ese token.

## What Changes
- `assetOptions.permittedFileTypes`: solo JPEG, PNG, WebP, GIF y AVIF.
- `MediaStorageStrategy`: antes de guardar un original, comprueba la extensión y el contenido real con sharp. Un SVG renombrado a `.png` se rechaza.
- `/assets` responde con:
  - `X-Content-Type-Options: nosniff`;
  - `Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox`;
  - `Content-Disposition: attachment` para lo que no es imagen raster, como un SVG subido antes de esta regla.
- Mover el token del dashboard a una cookie queda como trabajo aparte.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `security`: requisito nuevo, «Assets sin contenido ejecutable».

## Impact
- **Servidor:** `media` (validación) y `security` (cabeceras de `/assets`). Sin migraciones.
- **Datos:** en la base local hay solo JPEG, PNG y WebP.
