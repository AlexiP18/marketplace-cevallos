## MODIFIED Requirements

### Requirement: Directorio público de vendedores activos
La consulta pública del directorio SHALL listar únicamente perfiles con estado activo. La consulta pública por slug y el taller asociado a un producto SHALL responder solo con perfiles activos; un perfil pendiente, rechazado o suspendido no SHALL exponer su dirección ni su contacto.

#### Scenario: Directorio con perfiles pendientes
- **GIVEN** un perfil activo y otro pendiente
- **WHEN** se consulta el directorio público
- **THEN** solo aparece el perfil activo

#### Scenario: Perfil suspendido por slug
- **GIVEN** un taller suspendido
- **WHEN** se consulta su perfil público por slug o el taller de uno de sus productos
- **THEN** la respuesta es vacía y no incluye su dirección ni su teléfono
