## ADDED Requirements

### Requirement: Desconectar Cloudinary con confirmación
Con una cuenta de Cloudinary conectada, la tarjeta de Cloudinary SHALL ofrecer «Desconectar», que pide confirmación en un modal. «Volver al sistema» SHALL abrir un modal que explique que primero se debe desconectar Cloudinary. El dashboard no SHALL usar alertas del navegador en esta página.

#### Scenario: Volver al sistema
- **GIVEN** un taller con Cloudinary conectado
- **WHEN** pulsa «Volver al sistema»
- **THEN** un modal le pide desconectar Cloudinary y ofrece hacerlo desde ahí

### Requirement: Inicio de sesión del dashboard al cambiar de cuenta
El dashboard SHALL mostrar el inicio de sesión al salir de una cuenta y entrar con otra, sin quedar en blanco ni necesitar una recarga forzada.

#### Scenario: Cambio entre almacenes
- **WHEN** un usuario cierra la sesión de un almacén y entra con la cuenta de otro
- **THEN** el formulario y el dashboard del otro almacén cargan sin recargar la página
