## Implementation
- [x] 1.1 «Plantillas» arriba del lienzo y de las propiedades; editor en dos columnas.
- [x] 1.2 Fila horizontal de plantillas con botones y la plantilla abierta visible.
- [x] 1.3 Pruebas, tipos y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-77 (MR !30).

## Evidence
- 1.1–1.2: `test/label-template-strip.test.cjs` (2 pruebas). Navegador como jorgito (Nike), con 7 plantillas (6 temporales, borradas después):
  - **1366 px:** la sección «Plantillas» queda arriba del lienzo y el editor en columnas de 727 y 300 px; la fila mide 1504 px en 1013 visibles, en una sola línea; «siguientes» lleva a 491 px y «anteriores» vuelve a 0, desactivándose en cada extremo.
  - **390 px:** el editor queda en una columna; la fila se desplaza de 0 a 216 px.
  - En ambos: la plantilla abierta queda resaltada y visible, y la página no desborda.
- 1.3: servidor `check-types:dashboard` y arquitectura; `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.
