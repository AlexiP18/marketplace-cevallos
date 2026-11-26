## MODIFIED Requirements

### Requirement: Assets sin contenido ejecutable
El sistema SHALL aceptar como assets solo imágenes raster (JPEG, PNG, WebP, GIF y AVIF), comprobando también su contenido. El selector de imágenes del dashboard SHALL mostrar solo esos formatos al elegir archivos, descartar los demás al arrastrar e indicar los formatos permitidos. `/assets` SHALL responder con `nosniff` y una CSP que impida ejecutar scripts, y SHALL entregar como descarga cualquier archivo que no sea una imagen raster.

#### Scenario: SVG con script
- **WHEN** alguien sube un SVG, aunque lo declare como `image/png` o le ponga extensión `.png`
- **THEN** la subida se rechaza y no se guarda ningún archivo

#### Scenario: Selector de imágenes
- **WHEN** un almacenista abre «Seleccionar imagen» y elige subir desde la computadora
- **THEN** la ventana de archivos no muestra los SVG y el modal indica «Formatos permitidos: JPG, PNG, WebP, GIF o AVIF»

#### Scenario: Archivo antiguo no raster
- **GIVEN** un SVG guardado antes de esta regla
- **WHEN** se abre su dirección en `/assets`
- **THEN** se descarga, con una CSP `sandbox`, en vez de mostrarse en el origen del dashboard
