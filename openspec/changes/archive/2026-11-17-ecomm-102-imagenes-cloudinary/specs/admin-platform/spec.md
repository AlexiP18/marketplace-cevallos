## ADDED Requirements

### Requirement: Almacenamiento de imágenes
Con Cloudinary configurado, las imágenes SHALL guardarse en la cuenta del marketplace, en una carpeta por taller, y servirse desde su CDN con formato y calidad automáticos. Sin esa configuración SHALL guardarse en el disco del servidor. Antes de guardar un original, el sistema SHALL girarlo según su orientación, reducirlo a 2000 px como máximo y quitarle los metadatos, incluida la ubicación GPS.

#### Scenario: Foto de celular de un taller
- **GIVEN** Cloudinary configurado
- **WHEN** un taller sube una foto de 4160×3120 con ubicación GPS
- **THEN** el original queda en la carpeta del taller, mide como máximo 2000 px y no conserva el GPS

#### Scenario: Imágenes existentes
- **WHEN** se migran a Cloudinary las imágenes guardadas en disco
- **THEN** la tienda y el dashboard las muestran desde el CDN sin cambiar la base de datos
