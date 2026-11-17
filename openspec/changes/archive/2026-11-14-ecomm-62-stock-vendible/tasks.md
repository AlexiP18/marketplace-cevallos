## Implementation
- [x] 1.1 Rechazar el ajuste nativo para toda variante de un taller, con o sin perchas.
- [x] 1.2 Matriz de variantes: stock en percha y sin ubicar.
- [x] 1.3 Bodega: aviso de stock sin ubicar y de crear la primera percha.
- [x] 1.4 Datos locales: percha P-A01 en Taller Artesanal y ubicación del stock pendiente.
- [x] 1.5 Pruebas, build, documentación y validación de OpenSpec.
- [x] 1.6 Publicar MR (!15) y registrar evidencia en ECOMM-62.

## Evidence
- 1.1: `node --test test/*.test.cjs` reporta 111 pruebas aprobadas. Incluye «el ajuste nativo se rechaza para cualquier variante de un taller, aunque no tenga perchas».
- 1.2–1.3: `npm run check-types:dashboard` no reporta errores propios.
- 1.4 (solo local): Wonderland pasó 90 pares a P-A01 y quedaron 0 sin ubicar. Taller Artesanal creó P-A01 y ubicó 38 pares. Quedan 2 pares reservados en Default Stock Location, que no se mueven por diseño. En la Shop API, Samba tiene 3/3 variantes disponibles y Zapatilla Aero 10/10.
- 1.5: se actualizó `deploy/MARKETPLACE.md`. Pasan `npm run build -w server` y `npm run spec:validate`.
- 1.6: MR !15 (pipeline #3065958047 aprobado). Evidencia en ECOMM-62.
- No verificado: producción. Sus datos (130 pares sin ubicar) no se modificaron; corregirlos requiere desplegar y confirmación explícita.
