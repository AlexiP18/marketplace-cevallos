## Why
ECOMM-89: https://linear.app/joel-penaloza/issue/ECOMM-89

Se pidió, en el inicio, un carrusel de tarjetas de talleres que avance solo, en ciclo continuo. Cada tarjeta debe mostrar el logo, el nombre, la cantidad de productos y el enlace al taller. Hasta ahora el inicio mostraba una cuadrícula fija con seis talleres, sin la cantidad de productos.

## What Changes
- **Servidor:** la Shop API ofrece `workshopProductCounts`, con los productos publicados de cada taller activo, calculados en una sola consulta con las reglas del catálogo público.
- **Tienda:** el inicio muestra todos los talleres activos en un carrusel continuo. Cada tarjeta tiene:
  - la franja con el fondo que eligió el taller;
  - el logo o las iniciales;
  - el nombre;
  - la cantidad de productos;
  - el enlace «Ver taller y productos».
- **Accesibilidad:**
  - se pausa con el mouse encima, al enfocar una tarjeta o con su botón;
  - las copias para el ciclo son inertes;
  - con «reducir movimiento» no hay animación y la fila se desplaza a mano.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: talleres en el inicio.
- `seller-management`: conteo público de productos por taller.

## Impact
- **Servidor:**
  - `SellerProfileService.workshopProductCounts`;
  - tipo `WorkshopProductCount` y consulta en `multivendor/api/shop.graphql.ts`;
  - resolver público;
  - prueba `test/workshop-product-counts.test.cjs`.
- **Tienda:**
  - `features/seller/discovery.tsx` (antes, cuadrícula);
  - `workshops/workshop-carousel.tsx` (cliente);
  - `getWorkshopProductCounts`;
  - estilos `.workshop-*`;
  - mensajes `Workshops.carousel` en es/en/de;
  - prueba `tests/seller/workshop-carousel.test.mjs`.
