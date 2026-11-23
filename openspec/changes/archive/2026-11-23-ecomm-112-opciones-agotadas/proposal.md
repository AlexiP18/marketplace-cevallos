## Why
ECOMM-112: https://linear.app/joel-penaloza/issue/ECOMM-112

El propietario pidió que la ficha del zapato desactive las opciones sin existencias, para facilitar la elección de talla, color, capellada y suela.

**Situación actual:** la ficha muestra todas las opciones que usa alguna variante, aunque esté agotada. El comprador descubre que no hay existencias después de completar la selección, con «Agotado» o «Esta combinación no está disponible».

## What Changes
- **Opción desactivada:** cuando ninguna variante con existencias la combina con lo ya elegido en las demás características.
  - Se ve atenuada, tachada y con la etiqueta «Agotado», y no se puede elegir.
  - La selección de la propia característica no cuenta, así que se puede cambiar de talla directamente.
- **«Limpiar selección»:** quita lo elegido y los parámetros de la URL.
- **Guía de tallas:** si el número recomendado está agotado en la combinación elegida, lo indica y no ofrece elegirlo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: requisito nuevo, «Opciones sin existencias desactivadas en la ficha».

## Impact
- **Código:**
  - `apps/storefront/src/features/products/product-options.ts`: `getSelectableOptionIds`;
  - `components/product-info.tsx`;
  - mensajes es, en y de.
- **Backend:** sin cambios. La disponibilidad sale del `stockLevel` de la Shop API, y el servidor sigue validando las existencias al añadir al carrito (RNF-08: la autoridad del inventario es el backend).
- **Datos y migraciones:** ninguno.
