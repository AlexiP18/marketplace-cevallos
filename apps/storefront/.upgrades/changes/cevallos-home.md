---
type: patch
areas:
  - site
  - tooling
  - products
  - search
  - cart
  - checkout
  - platform.next
---

## Intent

Rediseñar la tienda, catálogo, ficha, carrito y checkout del marketplace de Cevallos usando shadcn/ui y Lucide existentes. La portada consulta el catálogo público sin depender de electronics. Los tokens de color, superficies y tipografía se comparten entre todo el recorrido de compra.

## Invariants

Se conservan las rutas de catálogo, registro de vendedor, cuenta y compra. La autorización y publicación del catálogo siguen controladas por Vendure. Se mantienen los idiomas en/de existentes.

## Integration guidance

Conservar las traducciones personalizadas de Home/Hero. Los enlaces de la portada utilizan buttonVariants con enlaces semánticos. FeaturedProductsQuery se limita al contrato ProductCard del dominio de productos.

SearchInput pertenece ahora a features/search, usa las traducciones propias de Search y se reutiliza desde navegación y catálogo. buttonVariants está separado en un módulo sin directiva de cliente para poder invocarse desde Server Components. Se preservan validaciones, importes y mutaciones existentes del carrito y checkout.

## Verification

Comprobar tipos, compilación del storefront y navegación a búsqueda/registro de vendedores. Comprobar el catálogo con productos publicados y con catálogo vacío. No se ejecutan pruebas de rendimiento.
