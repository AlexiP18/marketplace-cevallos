## Estrategia de almacenamiento propia
Vendure trae una estrategia para S3, pero no para Cloudinary. `CloudinaryAssetStorageStrategy` implementa `AssetStorageStrategy` con `fetch` y la API firmada de Cloudinary (SHA-1), sin dependencias nuevas.

- **Identificadores:** se guardan los mismos que con el disco (`talleres/nike/source/3f/foto.jpg`). El `public_id` es `<carpeta>/<identificador>`, sin la extensión en imágenes y vídeos. Así la migración no cambia la base de datos y se puede volver al disco.
- **Conflictos:** se sube con `overwrite=false`. Si Cloudinary devuelve un recurso existente, se rechaza, para no apuntar dos imágenes al mismo archivo. `fileExists` consulta la API de administración y, si no encuentra el archivo, también el disco.
- **Lectura inmediata:** Vendure lee el original justo después de subirlo para crear la vista previa. Los últimos archivos escritos se guardan dos minutos en memoria para no descargarlos.
- **Mientras no se migre:** si Cloudinary responde 404 al leer, se lee del disco. Esto mantiene las URLs antiguas `/assets/…`.
- **Caché:** la de transformaciones (`cache/…`) se queda en disco, porque solo la usan esas URLs antiguas.

## URLs públicas
`toAbsoluteUrl` devuelve `https://res.cloudinary.com/<cloud>/image/upload/f_auto,q_auto/v1/<public_id>.<ext>`.

- **Parámetros del dashboard:** Cloudinary ignora los que añade el dashboard (`?preset=tiny`, `?w=…`): responde 200 con la imagen optimizada. Se comprobó con la cuenta real.
- **Metadatos:** las entregas transformadas no incluyen EXIF.

## Carpeta por taller
`ChannelAssetNamingStrategy` extiende `HashedAssetNamingStrategy`, que recibe el `RequestContext`, y antepone `talleres/<código>` o `marketplace`. El prefijo `talleres/` evita que un código de canal choque con las carpetas internas `cache`, `source` o `preview`.

## Normalización de originales
`NormalizedSourceStorageStrategy` envuelve cualquier almacenamiento y procesa los originales (`…/source/…`) JPG, PNG y WebP:
- los gira según su EXIF;
- los reduce a 2000 px;
- quita EXIF, XMP e IPTC y conserva el perfil de color.

Si no hace falta ningún cambio, o el archivo no es procesable (GIF, SVG, animaciones, PDF), se guarda tal cual. Como Vendure lee el original guardado, el ancho, el alto y el tamaño registrados son los ya normalizados.

## Migración
`migrate-assets-to-cloudinary` recorre `source/` y `preview/` del disco y sube los archivos tal cual. Así coinciden con el ancho, el alto y el tamaño registrados. Es idempotente: omite lo existente y comprueba cada archivo en el CDN. Por defecto solo simula; `--apply` sube los archivos.

## Alternativas descartadas
- **Una cuenta de Cloudinary por taller:** Vendure no sabe qué taller sube cada archivo al guardarlo. Además, una cuenta ajena perdida o sin cuota rompería el catálogo.
- **Redirigir `/assets` al CDN:** depende de que el optimizador de Next siga redirecciones, y añade un salto a cada imagen.
