## Why
ECOMM-74: https://linear.app/joel-penaloza/issue/ECOMM-74

En la ficha de producto, las opciones de color solo mostraban el nombre («Negro / Blanco»), y los títulos de las características (rango de talla, color, capellada, suela) no se distinguían a simple vista.

## What Changes
- **Opciones de color:** cada una muestra un círculo con su color, dividido en diagonal si la combinación tiene dos colores y en porciones si tiene tres.
  - Se usan los colores registrados en la opción (campo «Colores de la opción», código hexadecimal).
  - Si la opción no los tiene, el color se deduce del nombre con una paleta de colores comunes del calzado.
  - Si no se reconoce el color, se muestra solo el nombre.
- **Títulos:** «Rango de talla» lleva una regla, «Color» una paleta, «Capellada» capas y «Suela» huellas.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: apariencia de las opciones de la ficha.

## Impact
- Storefront:
  - `features/products/option-visuals.ts` (puro) y `option-colors.ts` (consulta de los colores de las opciones);
  - `product-info.tsx` y la ruta de la ficha;
  - pruebas en `tests/products/option-visuals.test.mjs`.
- Sin cambios en el servidor: la Shop API ya expone `ProductOption.customFields.colores`.
