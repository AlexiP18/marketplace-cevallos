## Implementation
- [x] 1.1 Búsqueda por estilo y estilos disponibles en el servidor.
- [x] 1.2 Filtro «Estilo» en píldoras e ícono del título en la tienda.
- [x] 1.3 Mensajes es/en/de, pruebas, tipos, lint y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-90 (MR !43).

## Evidence
- **Servidor:**
  - `test/footwear-style.test.cjs` (2 pruebas): parámetro enlazado, el estilo fuera de la contención JSONB, orden y alcance de los estilos;
  - todas las pruebas del servidor;
  - `tsc --noEmit`.
- **API local:**
  - estilos: Hombre ofrece Zapatillas, Casual, Urbano, Botas y Sandalias; Mujer, Zapatillas, Casual, Urbano, Botas y Flats; Nike, Zapatillas, Urbano y Escolares;
  - búsqueda en Hombre: Botas da 1 (Bota Trekking), Zapatillas 3, Zapatillas con talla 38 da 1, NoExiste da 0 sin error, y sin filtro 9.
- **Tienda:**
  - 110 pruebas;
  - `check-types`;
  - ESLint.
- **Captura** de Hombre con `?estilo=Zapatillas`: ícono en el título, píldora Zapatillas marcada y 3 productos.
- `openspec validate --strict` es válido. Avisa que el MODIFIED solo se puede archivar después de ECOMM-80, que añade ese requisito, en el orden de la cadena.
- Sin desplegar.
