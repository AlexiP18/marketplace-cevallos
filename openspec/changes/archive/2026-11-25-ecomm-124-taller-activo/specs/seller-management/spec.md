## ADDED Requirements

### Requirement: Registro público sin assets ajenos ni enumeración de correos
El registro público de talleres no SHALL aceptar un asset existente como logo. Si el correo de la cuenta ya existe, la respuesta pública no SHALL confirmarlo.

#### Scenario: Correo ya usado
- **WHEN** alguien registra un taller desde la tienda con un correo que ya tiene cuenta
- **THEN** el registro no se crea y el mensaje sugiere usar otro correo o recuperar la contraseña, sin decir que el correo existe
