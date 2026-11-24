## ADDED Requirements

### Requirement: Cambio de contraseña verificado
Un administrador SHALL cambiar su contraseña desde el perfil indicando la contraseña actual, la nueva y su confirmación. El dashboard SHALL indicar si la confirmación coincide. El servidor SHALL verificar la contraseña actual y la política de 8 a 72 caracteres, y SHALL rechazar cambiarla por `updateActiveAdministrator` sin esa verificación.

#### Scenario: Contraseña actual incorrecta
- **WHEN** el superadministrador escribe una contraseña actual incorrecta y una nueva confirmada
- **THEN** la contraseña no cambia y se muestra «La contraseña actual no es correcta.»

#### Scenario: Confirmación distinta
- **WHEN** la confirmación no coincide con la nueva contraseña
- **THEN** el dashboard lo indica y no envía el cambio

#### Scenario: Cambio sin la contraseña actual
- **WHEN** se llama a `updateActiveAdministrator` con `password`
- **THEN** la API devuelve un error y la contraseña no cambia
