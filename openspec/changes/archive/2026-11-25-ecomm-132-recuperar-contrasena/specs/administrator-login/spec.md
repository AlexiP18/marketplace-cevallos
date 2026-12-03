## ADDED Requirements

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
