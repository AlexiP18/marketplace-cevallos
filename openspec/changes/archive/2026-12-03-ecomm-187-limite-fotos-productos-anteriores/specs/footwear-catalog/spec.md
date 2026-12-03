## MODIFIED Requirements

### Requirement: Fotos del producto
Un producto SHALL tener como máximo 4 fotos. El bloque «Fotos» SHALL permitir elegir la principal, cambiar el orden y quitar fotos, y SHALL NOT agregar más de las que caben. El servidor SHALL rechazar un producto con más de 4 fotos al crearlo, al cambiar sus fotos o al guardar la ficha. Habilitar, deshabilitar o asignar a un canal SHALL NOT revisar el número de fotos.

#### Scenario: Elegir seis fotos
- **GIVEN** un producto con 2 fotos
- **WHEN** el administrador elige 4 fotos más
- **THEN** se agregan 2 y se indica que solo caben 4

#### Scenario: Producto anterior con más de 4 fotos
- **GIVEN** un producto anterior con 5 fotos
- **WHEN** el administrador lo deshabilita desde la lista
- **THEN** el cambio se guarda
- **AND** al guardar su ficha se indica que tiene 5 fotos y solo caben 4
