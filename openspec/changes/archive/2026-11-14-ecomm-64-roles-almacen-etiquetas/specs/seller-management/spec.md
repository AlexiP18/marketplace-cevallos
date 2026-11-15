## MODIFIED Requirements

### Requirement: Usuarios de cada almacén
Un administrador del almacén SHALL poder crear, editar y desactivar usuarios asociados únicamente a su canal, con los perfiles Administrador, Bodeguero y Despachador. El titular inicial del almacén SHALL permanecer identificado y no podrá desactivarse desde este apartado. La creación de bodegueros y despachadores no SHALL requerir permisos para administrar administradores del canal.

#### Scenario: Alta de bodeguero
- **GIVEN** un administrador autorizado en el canal de su almacén
- **WHEN** crea un bodeguero con datos y contraseña válidos
- **THEN** se crea una cuenta de Vendure con un rol limitado al canal del almacén y permisos de consulta para catálogo y pedidos

#### Scenario: Alta de despachador
- **GIVEN** un administrador autorizado en el canal de su almacén
- **WHEN** crea un despachador
- **THEN** la cuenta puede consultar pedidos y datos de entrega del canal, sin permisos generales para modificar pedidos ni pagos

#### Scenario: Primer bodeguero del almacén
- **GIVEN** un almacén sin roles de bodeguero ni despachador y su administrador sin permiso para crear administradores
- **WHEN** el administrador crea el primer bodeguero
- **THEN** se crea el rol del bodeguero solo en el canal de ese almacén y la cuenta puede iniciar sesión

#### Scenario: Protección entre almacenes
- **GIVEN** un usuario de un almacén
- **WHEN** intenta editar o desactivar una cuenta de otro almacén
- **THEN** la operación se rechaza

#### Scenario: Desactivación
- **GIVEN** un usuario adicional de un almacén
- **WHEN** un administrador autorizado desactiva su acceso
- **THEN** la cuenta se elimina lógicamente y deja de aparecer entre los usuarios activos
