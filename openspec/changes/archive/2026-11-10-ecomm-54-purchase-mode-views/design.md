## Context
La página editorial anterior sigue compuesta por HeroSection, CategoryNavigation, FeaturedProducts y WorkshopDirectory. El catálogo técnico tiene modo sincronizado en URL pero cambia únicamente sus acciones.

## Decisions
Restaurar la composición editorial desde Git como página B2C. Resolver modo en servidor para SSR y metadatos. El conmutador usa navegación App Router conservando query e idioma, sin recargar el documento. Los filtros técnicos conservan su navegación local. Reutilizar carrito y checkout existentes sin duplicar reglas de negocio.

## Scope and rollout
Propietarios: site/home para presentación editorial y features/catalog para catálogo mayorista. Composición en la ruta pública. Sin cambios backend ni persistencia. Despliegue normal de storefront mediante GitLab/boxd. Comprobar tipos, pruebas, compilación y ambos modos públicos antes de cerrar entrega.
