---
type: patch
areas:
  - tooling
---

## Intent

Permitir imágenes del servidor Vendure configurado al desplegar en boxd.

## Invariants

Las imágenes remotas se limitan al origen configurado y a `/assets/**`. Las IP privadas no se permiten en producción.

## Integration guidance

Configurar VENDURE_SHOP_API_URL durante la compilación y ejecución. Conservar los dominios adicionales si el despliegue usa otro proveedor de imágenes.

## Verification

Compilar el storefront y comprobar una imagen del catálogo servido por HTTPS. No se ejecutan pruebas de carga.
