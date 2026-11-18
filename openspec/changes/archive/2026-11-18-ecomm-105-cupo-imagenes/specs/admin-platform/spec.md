## ADDED Requirements

### Requirement: Cupo de imágenes del taller
Cada taller SHALL tener un cupo de imágenes en el almacenamiento del sistema, de 5 GB por defecto. Desde el 80 % del cupo, el dashboard SHALL sugerir conectar la cuenta de Cloudinary propia del taller. Si un taller sin cuenta de Cloudinary conectada alcanzó su cupo, el sistema MUST rechazar sus subidas nuevas con un mensaje que indique cómo liberar espacio o conectar Cloudinary. Al conectar su cuenta, las fotos de productos existentes del taller SHALL trasladarse a ella.

#### Scenario: Taller cerca del límite
- **GIVEN** un taller que usa el 85 % de su cupo
- **WHEN** abre Multivendedor → Imágenes
- **THEN** ve su uso y la sugerencia de conectar Cloudinary

#### Scenario: Taller sin espacio
- **GIVEN** un taller sin Cloudinary que alcanzó su cupo
- **WHEN** sube una imagen
- **THEN** la subida se rechaza con un mensaje que sugiere borrar imágenes o conectar Cloudinary

#### Scenario: Conectar Cloudinary libera espacio
- **WHEN** un taller conecta su cuenta de Cloudinary
- **THEN** sus fotos de productos existentes pasan a su cuenta y dejan de contar en su cupo
