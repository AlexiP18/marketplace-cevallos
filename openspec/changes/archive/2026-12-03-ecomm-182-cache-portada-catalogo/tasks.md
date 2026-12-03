## Implementation
- [x] 1.1 Caché de 10 s de la página sin stock en `PublicCatalogService`, con clave por canal, idioma, moneda y entrada.
- [x] 1.2 Stock vendible, umbrales, perchas y estado del taller en vivo; `inStock` sin caché.
- [x] 1.3 Invalidación por eventos con contador de generación; lectura compartida entre solicitudes simultáneas.

## Evidencia
- [x] 2.1 `public-catalog-models.test.cjs`: 3/3. La prueba nueva falla si se quita la generación de la clave, si `inStock=false` usa la caché o si el idioma no forma parte de la clave.
