## ADDED Requirements

### Requirement: Assets sin contenido ejecutable
El sistema SHALL aceptar como assets solo imágenes raster (JPEG, PNG, WebP, GIF y AVIF), comprobando también su contenido. `/assets` SHALL responder con `nosniff` y una CSP que impida ejecutar scripts, y SHALL entregar como descarga cualquier archivo que no sea una imagen raster.

#### Scenario: SVG con script
- **WHEN** alguien sube un SVG, aunque lo declare como `image/png` o le ponga extensión `.png`
- **THEN** la subida se rechaza y no se guarda ningún archivo

#### Scenario: Archivo antiguo no raster
- **GIVEN** un SVG guardado antes de esta regla
- **WHEN** se abre su dirección en `/assets`
- **THEN** se descarga, con una CSP `sandbox`, en vez de mostrarse en el origen del dashboard
