# Marca de CalzArte

SVG oficiales proporcionados por el usuario el 9 de noviembre de 2026. Los archivos `brand/*.svg` conservan sus bytes, trazados, colores y proporciones originales. No necesitan servicios externos, fuentes ni scripts.

| Variante | Aplicación |
| --- | --- |
| Horizontal | Cabecera de tienda, con enlace al inicio |
| Vertical | Recurso oficial conservado para composiciones verticales |
| Solo marca tipográfica | Pie de tienda, acceso administrativo y cabecera administrativa en escritorio |
| Caja | Cabecera compacta de tienda, cabecera administrativa compacta y origen de los iconos del sitio |

La tienda conserva sus recursos en `apps/storefront/public/brand`; el dashboard en `apps/server/dashboard-public/brand`. La carpeta pública de Vite se configura explícitamente y la entrada HTML utiliza los iconos del dashboard bajo `/dashboard`. Las copias de caja y marca tipográfica en ambas aplicaciones son idénticas. Las marcas particulares de los vendedores permanecen bajo su gestión habitual.

Las superficies blancas mantienen legible la marca en los temas claro y oscuro sin filtros ni recoloreado. Las imágenes incluyen dimensiones intrínsecas y nombres accesibles; la cabecera adapta el ancho a móvil sin desplazar búsqueda, carrito o cuenta.

## Iconos

`favicon.svg` centra la caja completa dentro de un lienzo cuadrado blanco de 128×128 con margen. De ese recurso se generaron ICO (16/32/48) con Pillow y PNG opaco (180×180) con Sharp para pantalla de inicio. Ambas aplicaciones sirven las mismas variantes. Next declara los enlaces en sus metadatos compartidos por es/en/de; se retiró el favicon de plantilla por idioma para evitar que prevalezca sobre ellos. El dashboard sustituye el enlace del SDK y conserva su base de rutas y bundle de contextos.

El navegador puede conservar un favicon previo en caché; las solicitudes nuevas deben recibir el recurso de CalzArte. No se añade instalación PWA ni se altera el nombre configurable del sitio o sus variables de entorno.

## Integridad de los originales

| Archivo recibido | SHA-256 |
| --- | --- |
| `logo_calzarte_box_sanitize.svg` | `29e6e02b83aa7c06e0f9914dc9dc51a9a3b53d478dc86118478e1ae907afe8f6` |
| `logo_calzarte_horizontal_sanitize.svg` | `8087b278f7a799fa2b44f63eedf399556fe01cde23c28403725c23c413d1f1dc` |
| `logo_calzarte_vertical_sanitize.svg` | `52240d3c2c533302464c54cb19046d78865eccb4a72906a31d84f893844a8219` |
| `logo_only_calzarte_sanitize.svg` | `0b92346c6db23f59ca9b43be85fcff9a3c3772c4bdb51fd395550a82574773f9` |

## Verificación

Comprobar proporciones y contraste en claro/oscuro y anchos de 320/390/1440 px, acceso y recarga administrativos, iconos SVG/ICO/PNG servidos y ausencia del favicon de plantilla. La entrega de ECOMM-52 se registra con MR, pipeline, deployment.json, SHA activo y comprobación de navegador en Linear.

### Resultado local de ECOMM-52

30 pruebas de tienda, lint, tipos, upgrade:validate, regresión de entrada del dashboard y build completo (dashboard, servidor, Worker y storefront con Turbopack) correctos. Los 12 recursos servidos de ambas aplicaciones coinciden byte a byte con los originales o derivados esperados. ICO 16/32/48 y PNG 180 verificados.

Cabecera revisada en 320/390/1440 px: sin solapamiento con acciones; caja por debajo de 360 px y horizontal desde ese ancho. Tienda y acceso compilado revisados en claro/oscuro; fondo de marca blanco y proporciones conservadas. El HTML administrativo conserva base /dashboard/, con iconos resueltos bajo esa ruta. No se utilizaron CSS o imágenes sustitutos para la revisión. Las capturas y logs locales quedan fuera de Git.

Teléfono físico y verificación con cuentas de almacén no se certifican aquí; el seguimiento móvil y por roles permanece en ECOMM-51. La evidencia de producción de esta marca debe registrarse después del pipeline, en GitLab y ECOMM-52.

### Adaptación ECOMM-53

El catálogo Swiss Industrial Craft conserva los originales y cambia el umbral de marca móvil a 400 px para alojar controles táctiles de 44 px. Los resultados anteriores de ECOMM-52 son históricos. La dirección visual y el flujo actual se documentan en [calzarte-catalog.md](calzarte-catalog.md).
