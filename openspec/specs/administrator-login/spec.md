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

### Requirement: Inicio de sesión con el canal del usuario
El dashboard SHALL iniciar sesión con el canal del usuario que entra, aunque quede guardado el canal de otro usuario. Si la consulta del usuario o del canal activo responde, con sesión, que no hay permiso, el dashboard SHALL olvidar la sesión y el canal guardados y mostrar el formulario. Un permiso denegado en otra pantalla o en la lista de canales MUST NOT cerrar la sesión. El personal del almacén SHALL tener los permisos que el dashboard necesita para arrancar.

#### Scenario: Taller después del superadministrador
- **GIVEN** un navegador donde antes entró el superadministrador
- **WHEN** un almacenista inicia sesión desde el formulario del dashboard
- **THEN** entra a su panel con el canal de su taller

#### Scenario: Sesión con el canal de otro taller
- **GIVEN** una sesión válida con el canal guardado de otro taller
- **WHEN** se abre el dashboard
- **THEN** se muestra el formulario de inicio de sesión en lugar de quedarse cargando

#### Scenario: Bodeguero del almacén
- **GIVEN** un usuario de perfil Bodeguero creado por un almacén
- **WHEN** inicia sesión desde el formulario del dashboard
- **THEN** entra a las pantallas de Bodega de su almacén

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

### Requirement: Recuperación de contraseña del panel
El inicio de sesión del dashboard SHALL ofrecer «¿Olvidaste tu contraseña?». Al pedirlo con un correo, el sistema SHALL responder lo mismo exista o no la cuenta, y SHALL enviar un enlace solo si el correo es de un administrador. El enlace SHALL vencer en una hora, SHALL servir una sola vez y SHALL abrir «Nueva contraseña» en el mismo inicio de sesión. Al guardar la nueva contraseña, el sistema SHALL aplicar la política de contraseñas y SHALL cerrar las sesiones abiertas de esa cuenta.

#### Scenario: Dueño de taller que olvidó su contraseña
- **GIVEN** el dueño de Wonderland, con acceso al panel
- **WHEN** pide el enlace con su correo, lo abre antes de una hora y guarda una contraseña de 12 caracteres
- **THEN** entra al panel con la nueva contraseña, y las sesiones anteriores de su cuenta ya no sirven

#### Scenario: Correo desconocido o de un cliente
- **WHEN** alguien pide el enlace con un correo que no es de un administrador
- **THEN** ve el mismo aviso que con un correo válido y no se envía ningún correo

#### Scenario: Enlace vencido o usado
- **WHEN** se abre un enlace de hace más de una hora, o uno ya usado
- **THEN** la contraseña no cambia y el panel ofrece pedir otro enlace

#### Scenario: Muchos intentos
- **WHEN** se piden más de 3 enlaces por hora para el mismo correo, o más de 10 desde la misma conexión
- **THEN** el sistema rechaza los siguientes con «Demasiados intentos»

### Requirement: Ver u ocultar cada contraseña
Los campos de contraseña de «Nueva contraseña» (restablecer), de «Cambiar contraseña» y de la contraseña del personal del almacén SHALL tener cada uno su propio botón para ver u ocultar lo escrito, con su nombre accesible y su estado.

#### Scenario: Ver solo la confirmación
- **WHEN** el usuario pulsa el icono de ver en «Confirmar nueva contraseña»
- **THEN** solo ese campo muestra el texto y el botón pasa a «Ocultar contraseña»
