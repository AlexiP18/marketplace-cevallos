## ADDED Requirements

### Requirement: Vistas previas de imágenes limitadas
Las vistas previas de las imágenes subidas SHALL tener como máximo 1600 px en su lado mayor, aunque el original sea más grande.

#### Scenario: Foto de celular
- **WHEN** un taller sube una foto de 4160×3120
- **THEN** se guarda el original y su vista previa mide 1600×1200
