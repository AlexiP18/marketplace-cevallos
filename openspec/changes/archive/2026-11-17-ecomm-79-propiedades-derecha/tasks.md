## Implementation
- [x] 1.1 «Propiedades de la etiqueta» en la columna derecha, encima de las propiedades del área o variable.
- [x] 1.2 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.3 Publicar MR y registrar evidencia en ECOMM-79 (MR !32).

## Evidence
- 1.1: `test/label-template-strip.test.cjs` (prueba nueva: un solo bloque, dentro de la columna derecha y antes del panel del área, sin fila con desplazamiento). Navegador como jorgito (Nike), dashboard en Vite (`:5173`):
  - **1366 px:** el bloque queda arriba de la columna derecha (300 px):
    - Nombre y Margen miden 266 px; Ancho y Alto, 129 px cada uno, lado a lado;
    - «Variables y contenido» y el lienzo quedan a la izquierda.
  - Con la plantilla «Etiqueta caja Nike 85×45» abierta y un área seleccionada, el panel «Área | Variable | Texto» aparece debajo del bloque.
  - Cambiar Ancho de 70 a 80 actualiza la proporción del lienzo (`70 / 40` → `80 / 40`). No se guardó.
  - **390 px:** una columna, con el lienzo primero y el bloque debajo.
  - En ambos anchos, sin desplazamiento horizontal ni errores de JavaScript.
- 1.2: servidor 174 pruebas, `check-types:dashboard`, `test:architecture`, `test:dashboard` y `npm run build -w server`; `test:deployment`; `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.
