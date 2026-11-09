# Proposal

## Why

[ECOMM-48](https://linear.app/joel-penaloza/issue/ECOMM-48) amplía la tienda existente
hacia una experiencia de marketplace de calzado, tomando como referencia la
claridad de compra de MercadoLibre y Amazon. El usuario confirmó español principal
conservando inglés y alemán y pidió consultar y utilizar herramientas del baúl.

## What Changes

- Reorganizar navegación, búsqueda, portada y catálogo alrededor de productos reales.
- Incorporar favoritos locales y feedback sonoro voluntario con sonidos CC0 de soundcn.
- Mejorar selección de variantes, tarjetas, filtros, carrito y progreso de checkout.
- Añadir español a todos los dominios de traducción existentes sin retirar en/de.
- Aplicar Impeccable al diseño y revisión, reutilizando shadcn, Lucide, Embla y Motion.

## Capabilities

### New Capabilities

- `storefront-shopping`: descubrimiento y compra accesible de calzado en el storefront.

### Modified Capabilities

Ninguna regla de precios, stock, reservas, pagos o autorización cambia.

## Impact

Storefront Next.js, sus traducciones, pruebas y notas de actualización. Se reutiliza
el MR !4 y la API Vendure existente. La implementación se publica para revisión;
no se despliega producción automáticamente desde esta rama de trabajo.
