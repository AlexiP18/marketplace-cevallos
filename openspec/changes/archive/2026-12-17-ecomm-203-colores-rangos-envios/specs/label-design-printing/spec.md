## ADDED Requirements

### Requirement: Lienzo estable con zoom
El lienzo del editor de etiquetas SHALL medirse sin depender de que aparezcan o desaparezcan las barras de desplazamiento, para no cambiar de tamaño en ciclo con cualquier zoom y con las columnas laterales abiertas.

#### Scenario: Zoom con las dos columnas abiertas
- **WHEN** el almacén pone el zoom entre 120 % y 130 % con las dos columnas abiertas
- **THEN** el lienzo queda quieto, sin parpadeo
