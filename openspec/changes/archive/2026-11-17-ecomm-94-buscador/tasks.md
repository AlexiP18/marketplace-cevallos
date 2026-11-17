## Implementation
- [x] 1.1 Batería de 35 búsquedas en `/search` y Mayorista B2B (antes y después).
- [x] 1.2 Regla única de término: normalización, plurales, código, estilo, tipo y género.
- [x] 1.3 Pruebas, tipos, builds, nota de actualización y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-94.

## Evidence
- **Antes:** «mocasin», «clasico», «OX-10», «NK-RN01», «SA-01», «Casual», «urbano», «Niño», «niños», «Adulto», «Hombre», «mujer», «zapatilla niño», «botas hombre» y «casual mujer» daban 0 en los dos caminos.
- **Después** (`/search`):
  - mocasin 1 y clasico 1;
  - OX-10, ox-10 y OX10 1 (Oxford Clásico); NK-RN01 y nk-rn 1; SA-01 1 (Samba);
  - Casual 3; urbano 2;
  - Niño, nino y niños 3; Infantil 1; Adulto 11;
  - Hombre 12 y mujer 11 (incluyen Unisex);
  - «zapatilla niño» 1, «botas hombre» 1 (Bota Trekking) y «casual mujer» 2.
  - Mayorista B2B devuelve los mismos productos (en variantes).
- **Con filtros:**
  - «zapatilla» con talla 38 da 4, con estilo Urbano 2, en Hombre 5 y en Nike 4;
  - páginas de 3 sin repetir;
  - orden por precio.
- **Caracteres especiales:** «100%» da 0, `'; drop table x; --` da 0 sin error, y `%`, `_`, `\` o «a» no filtran.
- **Tienda:** `/es/search?q=mocasin`, `OX10` y «botas hombre» muestran 1 producto.
- **Pruebas:** `test/footwear-search-terms.test.cjs` (3 pruebas) y las de filtros de calzado.
- Checks: servidor 224 pruebas, tienda 117 pruebas, lint, build de la tienda (95 páginas) y del servidor.
