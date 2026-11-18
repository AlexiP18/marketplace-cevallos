## MODIFIED Requirements

### Requirement: Inicio de sesión con el canal del usuario
El dashboard SHALL iniciar sesión con el canal del usuario que entra, aunque en el navegador quede guardado el canal de otro usuario. Si la consulta del usuario o del canal activo responde, con sesión, que no hay permiso, el dashboard SHALL olvidar la sesión y el canal guardados y mostrar el formulario de inicio de sesión. Un permiso denegado en otra pantalla o en la lista de canales MUST NOT cerrar la sesión. Los perfiles del personal del almacén SHALL tener los permisos que el dashboard necesita para arrancar en su canal.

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
