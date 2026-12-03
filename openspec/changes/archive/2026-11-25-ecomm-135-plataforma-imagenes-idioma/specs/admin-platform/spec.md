## MODIFIED Requirements

### Requirement: Almacenamiento de imágenes
El sistema SHALL guardar las imágenes en el disco del servidor, en una carpeta por taller; el marketplace MUST NOT usar una cuenta de Cloudinary general, aunque `CLOUDINARY_URL` esté definida. Antes de guardar un original, el sistema SHALL girarlo según su orientación, reducirlo a 2000 px como máximo y quitarle los metadatos, incluida la ubicación GPS.

#### Scenario: Foto de celular de un taller
- **WHEN** un taller sube una foto de 4160×3120 con ubicación GPS
- **THEN** el original queda en la carpeta del taller en el disco, mide como máximo 2000 px y no conserva el GPS

#### Scenario: Imágenes existentes
- **GIVEN** imágenes guardadas en disco y fotos ya trasladadas a la cuenta de un taller
- **WHEN** la tienda y el dashboard las muestran
- **THEN** se ven sin cambiar la base de datos

#### Scenario: Variable heredada
- **GIVEN** `CLOUDINARY_URL` definida en el servidor
- **WHEN** arranca la API
- **THEN** avisa que la variable ya no se usa y guarda las imágenes en disco

## ADDED Requirements

### Requirement: Idioma del dashboard
El dashboard SHALL mostrarse por defecto en español de Ecuador (es-EC), con fechas y monedas en ese formato. Los usuarios que tenían el inglés solo porque era el valor por defecto SHALL pasar a español; cualquier usuario SHALL poder cambiar el idioma después.

#### Scenario: Primer ingreso
- **WHEN** un almacenista abre el dashboard por primera vez
- **THEN** la interfaz está en español de Ecuador
