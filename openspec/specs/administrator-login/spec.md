# Inicio de sesión del administrador

## Purpose
Definir el acceso, la redirección según el perfil y la vigencia de las sesiones del administrador.

## Requirements

### Requirement: Acceso de usuarios activos
El administrador SHALL autenticar usuarios del dashboard con sus credenciales registradas. Una cuenta dada de baja SHALL perder sus sesiones y no SHALL poder iniciar otra. Los intentos fallidos SHALL mostrar una advertencia comprensible sin revelar si el correo existe.

#### Scenario: Cuenta dada de baja
- **GIVEN** un usuario de almacén desactivado
- **WHEN** intenta iniciar sesión
- **THEN** no obtiene acceso y ve una advertencia para revisar sus credenciales o contactar al administrador

### Requirement: Entrada según el perfil
Tras autenticarse, un usuario que entra en la página principal SHALL ser dirigido al área correspondiente: superadministrador a vendedores, administrador de almacén a productos, bodeguero a recepción y perchas, y despachador a alistamiento. Una ruta solicitada explícitamente SHALL conservarse para la misma cuenta. Si inicia sesión una cuenta distinta a la anterior del navegador, SHALL abrirse su área inicial y no la ruta de la sesión anterior.

#### Scenario: Bodeguero
- **GIVEN** un usuario con permisos de bodeguero
- **WHEN** inicia sesión sin una ruta de destino explícita
- **THEN** se abre recepción y perchas en su canal

#### Scenario: Cambio de cuenta en el mismo navegador
- **GIVEN** el superadministrador cerró sesión desde vendedores y el login conserva esa ruta
- **WHEN** un administrador de almacén inicia sesión
- **THEN** se abre productos de su almacén, sin la vista ni los datos del superadministrador

### Requirement: Expiración de sesión
La sesión del dashboard y storefront SHALL utilizar JWT firmado HS256 con identidad y rol, duración máxima de ocho horas y verificación de firma, emisor, audiencia y expiración en cada petición. Vendure SHALL conservar la sesión revocable y la autorización por canal en el servidor. El cierre de sesión SHALL revocar la sesión y eliminar el token del cliente. Si la API rechaza el token, el dashboard SHALL eliminarlo y mostrar el inicio de sesión.

#### Scenario: Sesión vencida
- **WHEN** un usuario solicita un recurso protegido después de caducar su JWT
- **THEN** se rechaza el acceso y debe volver a autenticarse

#### Scenario: Token revocado al recargar
- **GIVEN** un navegador que conserva el token de una sesión cerrada
- **WHEN** se abre el dashboard
- **THEN** se elimina el token y se muestra el formulario de inicio de sesión, no una pantalla en blanco
