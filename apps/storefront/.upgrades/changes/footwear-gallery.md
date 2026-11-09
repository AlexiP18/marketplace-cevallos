---
type: patch
areas:
  - products
  - tooling
---

## Intent

Mejorar la inspección del calzado mediante una galería táctil con Embla, ampliación accesible con Base UI y transiciones de fotos con Motion.

## Invariants

No se cambian variantes, stock, precios ni acciones del carrito. La galería admite catálogo sin imágenes y una sola foto. El diálogo conserva el cierre por Escape y la gestión de foco de Base UI.

## Integration guidance

Instalar dependencias con el lockfile raíz actualizado. ProductImageCarousel requiere productName además de images para los textos alternativos. Las transiciones usan LazyMotion y respetan movimiento reducido; no hay reproducción automática. Los eventos select/reInit de Embla se eliminan al desmontar.

## Verification

Verificados apertura, cierre por Escape, restauración de foco y controles desactivados con una foto. Revisada la vista de 390 px sin desbordamiento horizontal. Los tres productos actuales solo tienen una imagen: queda pendiente comprobar miniaturas y desplazamiento entre varias fotos, además del gesto en un teléfono físico. Verificar tipo y compilación del storefront; no realizar cobros para comprobar una galería.
