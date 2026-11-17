## Implementation
- [x] 1.1 PNG del logo e isotipo desde los SVG de la tienda (`scripts/email-logos.mjs`).
- [x] 1.2 Logo en el encabezado e isotipo en el pie de las 11 plantillas; URLs en `emailGlobals`.
- [x] 1.3 Pruebas, README de plantillas y verificación en Mailpit.
- [x] 1.4 Checks completos, MR y evidencia en ECOMM-97.

## Evidence
- **Mailpit:** el restablecimiento de contraseña muestra el logo en el encabezado (enlace a `http://localhost:3001`) y el isotipo en el pie, cargados desde `/brand/email/`. Ambos PNG responden 200 `image/png`.
- **Imágenes bloqueadas:** el encabezado muestra «CalzArte» en blanco, sin superposición.
- **Checks:**
  - servidor: 230 pruebas;
  - tienda: 122 pruebas;
  - builds de la tienda (95 páginas) y del servidor;
  - `spec:validate` y `upgrade:validate`.
