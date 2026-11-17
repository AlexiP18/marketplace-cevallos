## Implementation
- [x] 1.1 Círculo de color en las opciones de color (colores registrados o deducidos del nombre).
- [x] 1.2 Ícono en el título de cada característica.
- [x] 1.3 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.4 Verificación en el navegador (escritorio y móvil).
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-74 (MR !27).

## Evidence
- 1.1–1.2: `tests/products/option-visuals.test.mjs` (4 pruebas):
  - tipo de característica por código;
  - prioridad de los colores registrados y descarte de códigos inválidos;
  - deducción por nombre, incluidos «Azul marino y Blanco» y el máximo de 3 colores;
  - CSS del círculo;
  - integración en la ficha.
- 1.4: navegador a 1366 y 390 px:
  - `nike-zapatilla-running-air`: Gris / Azul, Blanco / Rojo y Negro / Blanco divididos en diagonal; íconos ruler, palette, layers y footprints;
  - `samba-1`: Rojo / Amarillo y Negro / Blanco;
  - `mocasin-artesanal`: Azul y Café sólidos;
  - sin errores en la página.
- Ningún producto activo tiene colores registrados en la opción: ese caso está cubierto por las pruebas, no en el navegador.
- No verificado: dispositivo físico. Producción sin desplegar.
