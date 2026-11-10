---
type: patch
areas:
  - catalog
  - site
  - search
---

## Intent

ECOMM-54 restaura la portada editorial anterior como B2C y reserva el catálogo técnico para modo=b2b.

## Invariants

El cambio de modo conserva idioma, parámetros y carrito; Vendure conserva autoridad sobre stock y precios. No cambia la API ni las reglas de reservas.

## Integration guidance

site/home compone las dos vistas en servidor, bajo Suspense por searchParams. PurchaseModeSwitch navega con App Router para actualizar la composición completa; los filtros técnicos continúan usando estado URL. Búsqueda y catálogo generales vuelven al flujo B2C /search; desde la vista mayorista la búsqueda conserva modo=b2b.

## Verification

Probar entrada directa B2C/B2B, alternancia, historial y conservación de parámetros en es/en/de. Ejecutar pruebas de catálogo/arquitectura, tipos, lint, build, upgrade:validate y OpenSpec.
