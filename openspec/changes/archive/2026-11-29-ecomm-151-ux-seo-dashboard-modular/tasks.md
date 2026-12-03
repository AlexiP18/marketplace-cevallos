## Implementation
- [x] 1.1 Higienizar `.gitignore` excluyendo notas sensibles de sesion y el kit externo de diseno sin afectar archivos de `apps/`.
- [x] 1.2 Documentar gobernanza frontend y corregir hallazgos P0 de accesibilidad, i18n (`es`/`en`/`de`) y `ConfirmDialog` accesible en el Dashboard.
- [x] 1.3 Limpiar componentes UI no usados y retirar `recharts` del Storefront (Etapa 1).
- [x] 1.4 Implementar `robots.txt`, `sitemap.xml`, tarjetas OpenGraph dinamicas, pagina 404 localizada, unificacion B2C/B2B, microinteracciones `motion/react` y guia de fotos de talleres (Etapa 2).
- [x] 1.5 Descomponer `warehouse`, `statistics`, `footwear-catalog` (`product-variant-matrix`) y `labeling` bajo fronteras RNF-08, declarar `recharts` en `apps/server` y documentar el plan OpenReplay LOPDP en `docs/observabilidad-ux-openreplay.md` y `docs/architecture.md` (Etapa 3).
- [x] 1.6 Ejecutar verificaciones globales de tipos, lint, arquitectura, contrato y suites de servidor y tienda.

## Evidence
- **Despliegue (`npm run test:deployment`):** 15/15 pruebas aprobadas (0 fallos).
- **Arquitectura RNF-08 (`npm run test:architecture -w server`):** 5/5 pruebas aprobadas (0 fallos).
- **Contrato del dashboard (`npm run test:dashboard -w server`):** 1/1 prueba aprobada (0 fallos).
- **Tipos y lint:** `npm run check-types -w server` (0 errores), `npm run check-types:dashboard -w server` (0 errores propios; 16 ajenos del SDK de Vendure omitidos), `npm run check-types -w storefront` (0 errores) y `npm run lint -w storefront` (0 errores).
- **Suite del storefront (`npm test -w storefront`):** 196/196 pruebas aprobadas (0 fallos).
- **Suite del servidor (`node --test test/*.test.cjs` en `apps/server` con `APP_ENV=dev`):** 416/416 pruebas aprobadas (0 fallos).
- **Compilacion (`npm run build -w server`):** exit 0 (`vendure build all` para dashboard Vite, API server y worker). `npm run build -w storefront` compilo JS y TypeScript sin errores (`Compiled successfully`, `Finished TypeScript`), quedando su prerendering en `/en/sign-in` pendiente de ejecutarse con la API local de Vendure activa en `:3000` (contenedores Docker Postgres y Redis detenidos en esta sesion; el build completo ya habia pasado en Etapa 2 con `:3000` activo y `apps/storefront` no tuvo cambios posteriores).
- **Navegador (Chromium + `axe-core` sobre `http://localhost:5173/dashboard` con SuperAdmin):** `/dashboard/estadisticas-calzado` verificado en sus 5 pestanas (`0` `pageErrors`, `0` HTTP `>= 500`, `0` violaciones `axe` filtradas, `0px` de desbordamiento en `1280px` y `375px`, tabla con `caption` y `scope="col"`). Las rutas exclusivas de taller (`/warehouse/*`, `/etiquetas`, `/products`) mostraron el bloqueo esperado (`Seccion no disponible`) porque no existen contrasenas en texto plano de cuentas de taller en el repositorio ni en `.env`; quedan verificadas por compilacion Vite, tipado estricto y pruebas de contrato.
