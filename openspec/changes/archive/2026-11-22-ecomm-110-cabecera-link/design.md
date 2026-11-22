## Causa
Con `cacheComponents`, Next guarda en `.next/server/app/<ruta>.meta` las cabeceras de la respuesta prerenderizada. El middleware de `next-intl` (`alternateLinks: true`, el valor por defecto) añade `Link: <…/es>; rel="alternate"; hreflang="es", …` a cada respuesta. Al regenerarse la página, las cabeceras guardadas más las nuevas se vuelven a guardar: la lista crece en cada regeneración.

## Por qué quitar las cabeceras
Los idiomas alternativos ya están en los metadatos de la plantilla, los productos, las colecciones, los talleres y la ayuda. Faltaban en la portada y se añaden. Subir el búfer de nginx solo aplazaría el 502, porque la cabecera seguiría creciendo.
