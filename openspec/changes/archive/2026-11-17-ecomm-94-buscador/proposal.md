## Why
ECOMM-94: https://linear.app/joel-penaloza/issue/ECOMM-94

Se pidió comprobar que el buscador de la tienda funcione por nombre, código del calzado, estilo y tipo. Una batería de 35 búsquedas contra la API local mostró que `/search` (búsqueda nativa de Vendure) y Mayorista B2B (`calzarteCatalog`) solo comparaban el término con el nombre, el SKU y la descripción, distinguiendo tildes.

Daban 0 resultados:
- «mocasin» y «clasico» (sin tilde);
- los códigos de modelo «OX-10», «NK-RN01» y «SA-01»;
- los estilos «Casual» y «urbano»;
- los tipos «Niño», «niños» y «Adulto»;
- los géneros «Hombre» y «mujer»;
- combinaciones como «botas hombre».

## What Changes
- **Una sola regla para los dos caminos:** con un término, `/search` también usa la búsqueda de calzado (antes caía en la nativa).
- **Cada palabra del término** debe aparecer en el nombre, la variante, el SKU, el código del modelo (con o sin guion), el estilo, el tipo, el género o la descripción:
  - sin distinguir mayúsculas ni tildes;
  - con plurales simples («zapatillas», «niños», «escolares»);
  - Unisex cuenta para hombre y para mujer, y un producto sin tipo cuenta como Adulto, igual que en las categorías (ECOMM-80).
- **Orden:** sin un orden pedido, primero los productos cuyo nombre contiene más palabras.
- **Tienda:** el buscador indica «Busca por nombre, código, estilo o tipo…».

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-catalog`: búsqueda por término.

## Impact
- **Servidor:**
  - nuevo `footwear-catalog/footwear-search-terms.ts` (puro);
  - `catalog-attribute.ts` (condición y orden; deja `to_tsquery`);
  - prueba `test/footwear-search-terms.test.cjs`.
- **Tienda:** mensajes `Search.placeholder` y nota de actualización.
