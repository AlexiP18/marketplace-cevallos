## Implementation
- [x] 1.1 Servidor: `calzarteCatalog` paginado por modelo con `totalModels`.
- [x] 1.2 Tienda: una tarjeta por modelo con selectores de combinación; sin ubicación en Mayorista B2B.
- [x] 1.3 Pruebas y verificación en el navegador.
- [x] 1.4 Checks completos, MR y evidencia en ECOMM-98.

## Evidence
- **Antes:** 15 modelos en 34 tarjetas; «Bota Trekking» partido entre las páginas 1 y 2.
- **API (`calzarteCatalog`, 12 modelos por página):**
  - sin filtros: 15 modelos y 142 variantes en 2 páginas, ningún modelo partido;
  - con talla 38: 7 modelos y 16 variantes; con «zapatilla»: 7 y 71; con el taller Nike: 5 y 45; con stock: 15 y 142;
  - todas las variantes recibidas.
- **Navegador (`/es/storefront/catalogo?modo=b2b`):**
  - 12 tarjetas, una por modelo, en la página 1 de 2;
  - sin «Ubicación de almacenamiento»;
  - «Sandalia Confort» con 4 combinaciones: al cambiar de «Café / Negro» a «Negro» y luego a «sintetico» cambian el SKU y el resumen;
  - la curva solo ofrece las tallas 39–42 de la combinación, cuenta «3 / 6 pares» y vuelve a «0 / 6» al cambiar de combinación.
- **Checks:**
  - servidor: 232 pruebas;
  - `test:catalog-contract`: 5 modelos con 43 de 142 variantes;
  - tienda: 125 pruebas;
  - lint;
  - builds del servidor y de la tienda (95 páginas);
  - `spec:validate` y `upgrade:validate`.
