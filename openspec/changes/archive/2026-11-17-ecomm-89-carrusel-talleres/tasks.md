## Implementation
- [x] 1.1 Conteo de productos por taller en la Shop API.
- [x] 1.2 Carrusel continuo y accesible en el inicio.
- [x] 1.3 Mensajes es/en/de, pruebas, tipos, lint, build y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-89 (MR !42).

## Evidence
- **Servidor:**
  - `test/workshop-product-counts.test.cjs` (2 pruebas: reglas de la consulta y acceso público);
  - la API local devuelve GUSMAR 2, Nike 5, El Colibrí 3, Taller de Desarrollo 2 y Wonderland 3, iguales al total de `search(workshop)` de cada taller.
- **Tienda:**
  - `tests/seller/workshop-carousel.test.mjs` (3 pruebas);
  - 108 pruebas en total;
  - `check-types` y ESLint.
- **Inicio en local:**
  - el carrusel se capturó a mitad del recorrido, con el desvanecido en los bordes y el botón de pausa;
  - el HTML tiene cuatro copias de cada taller (5 talleres, repetidos hasta 6 tarjetas, más la copia del ciclo), todas con la cantidad correcta.
- **No verificado:** la pausa con el mouse y el modo de movimiento reducido en un navegador real; los cubren el CSS y su prueba.
- Sin desplegar.
