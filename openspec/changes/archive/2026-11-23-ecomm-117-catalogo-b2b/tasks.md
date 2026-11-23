## Implementation
- [x] 1.1 API: `suelas` en la búsqueda y `productWorkshops`.
- [x] 1.2 Al detal: panel desplazable, suela múltiple, filtro de taller, encabezado y taller en tarjetas.
- [x] 1.3 Tallas de la ficha de menor a mayor.
- [x] 1.4 B2B: solo con RUC, buscador en el encabezado, tallas ordenadas y filtro de color.
- [x] 1.5 Pruebas, tipos, ESLint, build del servidor y comprobación en el navegador.

## Evidence
- **API local:**
  - `suelas: ["caucho"]` → 6 modelos, `["tr"]` → 3 y `["caucho","tr"]` → 8 (un modelo tiene las dos);
  - `productWorkshops` devuelve el taller de productos sin WhatsApp.
- **Navegador (`/es/search`):**
  - encabezado «Todo el calzado de Cevallos» con 15 modelos, 5 talleres y las categorías;
  - con Caucho y TR elegidos, la URL queda `?suela=caucho&suela=tr` y salen 8 productos;
  - con el taller Wonderland, 3 productos, todos con «Wonderland» en el encabezado de la tarjeta.
- **Ficha de Oxford Clásico:** tallas 39, 40, 41, 42 y 43 (antes 43 → 39).
- **B2B:**
  - **Cliente de prueba sin RUC:** `?modo=b2b` muestra el inicio con el aviso «Mayorista B2B es para negocios con RUC», sin el selector y con el buscador normal.
  - **Con RUC registrado (cuenta local de prueba):**
    - aparece el selector;
    - el buscador del encabezado lleva el distintivo B2B;
    - las tallas van de 21 a 44;
    - los colores son los normalizados (Amarillo, Azul…), en lugar de códigos `#000000`;
    - con «Negro» y la búsqueda «bota» desde el encabezado: `?modo=b2b&color=negro&q=bota`.
- **Pruebas:**
  - tienda: 143, todas en verde. Nuevas: `wholesale-access`, suelas y taller en `footwear-filters`, y orden de tallas en `selectable-options`;
  - servidor: `footwear-sizes` (suelas) y las relacionadas, en verde.
