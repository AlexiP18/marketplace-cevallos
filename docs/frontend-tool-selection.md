# Selección de herramientas para el storefront

Se consultó devtools_graph.query_graph sobre el baúl `/home/joelpp/Escritorio/devtools-kit`, con la pregunta «Frontend UI React Tailwind shadcn herramientas tienda comercio electrónico». El grafo condujo al mapa Frontend & UI. Como sus fichas individuales no están representadas en el grafo actual, se leyeron las notas de shadcn/ui, Lucide, React Bits y Magic UI en `wiki/resources/tools`.

| Herramienta del baúl | Decisión en este cambio |
| --- | --- |
| shadcn/ui | Reutilizar componentes locales y buttonVariants para los enlaces de la portada. Ya está instalado, con Base UI y Tailwind. |
| Lucide | Usar los iconos existentes para ubicación, calzado y acción de catálogo, con texto visible y decoración oculta a lectores de pantalla. |
| React Bits | Posponer: no se necesita un efecto animado para resolver la navegación o mostrar el catálogo real. |
| Magic UI | Posponer: los bloques de marketing adicionales no son necesarios para esta primera adaptación. |

Referencias de implementación: https://ui.shadcn.com/docs/components/base/button y https://lucide.dev/guide/react/.

El alcance confirmado comprende toda la tienda: portada, marca en navegación/pie, catálogo y búsqueda, ficha, carrito y checkout. El sistema visual usa tokens de color cálidos, tipografía editorial y superficies comunes. Se reutilizan la API Vendure y las interacciones existentes. SearchInput se ubica en su dominio para compartirlo con la navegación y el catálogo móvil. Se conservan los idiomas en/de actuales; una localización completa al español requiere trabajar también las traducciones del resto de la tienda.
