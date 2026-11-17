---
type: patch
areas:
  - search
---

## Intent

ECOMM-94: el buscador encuentra por nombre, código del modelo, SKU, estilo, tipo y género, sin depender de tildes ni mayúsculas, y lo indica en su texto de ayuda.

## Invariants

- La búsqueda la resuelve el servidor (`CatalogAttribute`). La tienda envía el mismo `term` que antes.

## Integration guidance

- Solo cambia `Search.placeholder` en es/en/de.
- Con término, `/search` ya no usa la búsqueda nativa de Vendure, así que los resultados pueden ampliarse: por ejemplo, «hombre» incluye productos Unisex.

## Verification

- Probar `/search?q=` con «mocasin», «OX10» y «botas hombre».
- Ejecutar las pruebas y `npm run upgrade:validate`.
