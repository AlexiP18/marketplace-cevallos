## Backend
- `SellerProfileService.findActiveBySlug()` devuelve el perfil solo si su estado es `ACTIVE`. `sellerProfileBySlug` lo usa, y ningún consumidor necesitaba otros estados: el storefront no usaba la consulta.
- `Product.workshop` es un `@ResolveField` de la Shop API en el plugin `multivendor`. Busca el perfil activo cuyo canal contiene el producto. Si el producto pertenece a más de un taller o a ninguno, devuelve `null`, igual que el catálogo público (`public-catalog.service`), que exige un único dueño.

## Storefront
Todo vive en `features/seller/workshops/` y las rutas de `app/` son reexportaciones, según la regla de arquitectura.
- **Datos:** `activeSellerProfiles` pagina todo el listado (hasta 100 por página) y `sellerProfileBySlug` trae el detalle. Ambos usan caché por minutos con la etiqueta `seller-profiles`.
- **Productos:** se reutilizan `buildSearchInput` (con `workshop` = slug), `ProductGrid`, `FilterPanel`, `FootwearFiltersData` y `FacetFilters`, como en las colecciones. Un slug desconocido o inactivo devuelve `notFound()`.
- **Contacto:** `workshopContactLinks()` es un módulo puro que construye los enlaces:
  - `tel:` y `wa.me`, normalizando celulares de Ecuador `09…` a `5939…`;
  - redes y sitio web solo si la URL es `https:`.

  Así no se generan enlaces con datos mal formados.
- **Formas de pago:** no se muestran. `paymentModalities` es lo que el taller declaró al registrarse, no lo que el checkout ofrece realmente: PayPal depende de que el taller haya conectado su cuenta (ECOMM-60). Mostrarlo podría prometer un medio de pago no disponible.
- **SEO:** título, descripción, URL canónica por idioma y Open Graph con el logo del taller.

## Riesgos
- Con `loading.tsx` (necesario en Next 16 al leer `params` y `searchParams`), un slug inexistente responde HTTP 200 con la página 404 y `noindex`, como la ficha de un producto inexistente.
- Si en el futuro el slug y el código del canal dejaran de coincidir, el filtro de productos usaría el código del canal. Hoy el registro los iguala, y la página usa el slug.
