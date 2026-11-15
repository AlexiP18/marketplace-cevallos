## MODIFIED Requirements

### Requirement: Administración de perfiles
El administrador con permisos SHALL poder listar, consultar y actualizar los perfiles de vendedor de su canal. Solo el superadministrador SHALL poder aprobar, rechazar o suspender perfiles. El administrador de un almacén SHALL poder editar los datos de su propio almacén desde el dashboard. La cuenta de acceso del dueño (nombre, correo y foto) solo SHALL poder cambiarla el propio dueño o el superadministrador.

#### Scenario: Revisión de un perfil
- **GIVEN** un usuario autorizado y un perfil existente
- **WHEN** abre la ficha del vendedor
- **THEN** puede consultar sus datos y ejecutar las transiciones de estado disponibles

#### Scenario: Edición de datos del vendedor
- **GIVEN** un superadministrador y un perfil existente
- **WHEN** edita los datos del negocio, tributarios, administrador o cobro y guarda los cambios
- **THEN** la ficha muestra los datos actualizados y el correo de acceso coincide con la cuenta administradora

#### Scenario: Edición desde «Mi almacén»
- **GIVEN** el dueño de un almacén autenticado en su canal
- **WHEN** edita los datos de su negocio, tributación, cobro o su cuenta de acceso
- **THEN** los cambios se guardan solo en el perfil de ese almacén

#### Scenario: Otro administrador del almacén
- **GIVEN** un administrador adicional del mismo almacén
- **WHEN** intenta cambiar el nombre, el correo o la foto de la cuenta del dueño
- **THEN** la operación se rechaza, aunque sí puede actualizar los datos del negocio

## ADDED Requirements

### Requirement: Página del taller configurable por el almacén
El administrador del almacén del canal activo SHALL poder configurar el fondo, los colores principal y de acento, el lema, la descripción, el horario y los datos de contacto visibles de la página de su taller. El servidor SHALL validar estos valores y SHALL aceptar como fondo solo imágenes del canal del almacén.

#### Scenario: Personalización válida
- **GIVEN** el administrador de un almacén en su canal
- **WHEN** elige un fondo de la galería, colores y un lema, y guarda
- **THEN** la configuración queda asociada a su perfil y la tienda la recibe en el perfil público del taller

#### Scenario: Valores inválidos o ajenos
- **GIVEN** el administrador de un almacén
- **WHEN** envía un color que no es `#RRGGBB`, un fondo inexistente o una imagen de otro almacén
- **THEN** la operación se rechaza sin guardar cambios

#### Scenario: Usuario sin permiso
- **GIVEN** un bodeguero del almacén
- **WHEN** intenta consultar o guardar la página del taller
- **THEN** la operación se rechaza
