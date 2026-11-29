# Guía operativa de fotografía y optimización de medios para talleres

Esta guía estandariza la preparación de fotografías de calzado para `CalzArte (GAD Cevallos HUB)` usando herramientas web gratuitas y de ejecución local en el navegador (**BackgroundRemover** y **Squoosh**), mejorando la coherencia del catálogo, la velocidad de carga móvil y la vista previa al compartir por WhatsApp.

## 1. Captura fotográfica recomendada

* Coloca el zapato sobre una superficie limpia y bien iluminada con luz natural difusa (evita flash directo y sombras duras).
* Toma al menos **dos ángulos por modelo**:
  1. **Perfil lateral completo** (foto principal de portada y tarjetas sociales).
  2. **Ángulo tres cuartos** o suela/detalle de costura (fotos secundarias en galería).
* Evita recortes en puntera o talón: deja un margen libre uniforme alrededor de todo el par o pieza.

## 2. Eliminación local de fondo (`BackgroundRemover`)

1. Abre la herramienta **BackgroundRemover** en tu navegador (procesamiento local en dispositivo, sin subir originales a servidores externos de terceros).
2. Carga la foto del calzado y revisa que el contorno de cordones, suela y cuero quede limpio sin perforaciones.
3. Exporta sobre **fondo blanco sólido (`#FFFFFF`)** o transparente para su montaje uniforme.
   * Por coherencia con la galería de tienda y el catálogo mayorista B2B, la foto principal debe mostrarse sobre fondo claro limpio (`#FFFFFF`).

## 3. Redimensionamiento y compresión (`Squoosh`)

1. Abre la imagen ya limpia en **Squoosh**.
2. Configura las dimensiones antes de comprimir:
   * **Catálogo principal**: `1200 x 1200 px` (cuadrado 1:1) o `1200 x 900 px` (4:3), sin ampliar imágenes más pequeñas que el original.
3. Aplica el formato según uso:
   * **Web (catálogo, galería y variantes)**: formato **WebP** o **AVIF** con calidad **80 a 85**, verificando en el deslizador comparativo que se distinga la textura del cuero y las costuras sin artefactos.
   * **Compatibilidad con vistas previas de WhatsApp (Open Graph)**: conserva al menos la primera imagen o una copia ligera en **JPEG/PNG** si el almacenamiento de tu taller no realiza conversión automática, ya que las tarjetas Open Graph integradas incrustan directamente imágenes `image/jpeg` o `image/png`.
4. **Peso objetivo**: menos de **250 KB** por fotografía final (ideal entre `90 KB` y `200 KB`).

## 4. Lista rápida antes de subir al panel de Vendure

* [ ] El calzado ocupa alrededor del 75 % a 85 % del encuadre, centrado y sin bordes cortados.
* [ ] El fondo de la foto principal es uniforme (`#FFFFFF`) sin objetos distractores.
* [ ] El archivo final pesa menos de `250 KB` y mide al menos `1000 px` en su lado mayor.
* [ ] El nombre de archivo es descriptivo antes de cargar (ejemplo: `botin-cuero-miel-lateral.webp` o `logo-taller-gusmar.png`).
* [ ] La primera imagen del producto corresponde al perfil lateral limpio que aparecerá en la tienda y en las tarjetas compartidas por WhatsApp.
