## ADDED Requirements

### Requirement: SEO social y rastreo del storefront
El storefront SHALL exponer `/robots.txt`, `/sitemap.xml` y tarjetas OpenGraph dinamicas para la portada, fichas de producto y perfiles de taller en sus idiomas soportados, excluyendo las rutas privadas de compra y cuenta del rastreo automatizado.

#### Scenario: Consulta de robots y sitemap
- **WHEN** un rastreador o cliente HTTP solicita `/robots.txt` o `/sitemap.xml`
- **THEN** recibe respuestas validas con reglas que restringen `/api/`, carrito, checkout, cuenta e inicio de sesion, e incluyen las URLs publicas del catalogo y talleres

#### Scenario: Generacion de imagen social dinamica
- **WHEN** se solicita la ruta `opengraph-image` de la portada, de un modelo publicado o de un taller activo
- **THEN** el storefront genera una imagen PNG dinamica con la identidad de CalzArte y el titulo correspondiente, o un respaldo valido cuando la entidad no este disponible

### Requirement: Pagina 404 localizada
El storefront SHALL devolver estado HTTP 404 para rutas inexistentes dentro de `/<locale>/...` con un mensaje claro en el idioma activo y enlaces de recuperacion hacia el catalogo y talleres.

#### Scenario: Navegacion a una ruta inexistente
- **WHEN** un visitante accede a una URL desconocida bajo `/es/`, `/en/` o `/de/`
- **THEN** recibe HTTP 404 sin errores de aplicacion y ve enlaces accesibles para volver al inicio, explorar calzado o visitar los talleres
