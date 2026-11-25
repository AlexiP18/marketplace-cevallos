## Implementation
- [x] 1.1 Plus Jakarta Sans 700 y 800 (latino) con licencia OFL en `site/fonts/` y `next/font/local`.
- [x] 1.2 Prueba y build local de la tienda.
- [x] 1.3 MR (el despliegue y su verificación quedan en ECOMM-119 tras el merge).

## Evidence
- **Producción:** jobs 18308515286, 18308620279 y 18308743638 fallaron con el mismo error de fuente; el rollback dejó `507f679`.
- **Local, con el código de `main` y esta rama:** `next build` compila («Compiled successfully») y `.next/static/media` incluye los dos `woff2` (12 244 y 11 896 bytes).
- **Checks:** `tests/site/local-fonts.test.mjs`, `check-types` y ESLint, correctos.
