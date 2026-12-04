## ADDED Requirements

### Requirement: Un solo aviso de credenciales inválidas en español
Con el correo o la contraseña incorrectos, el inicio de sesión del dashboard SHALL mostrar un solo mensaje, en español: «El correo o la contraseña no son correctos.». Los demás errores de autenticación (cuenta sin verificar, enlace vencido o inválido, contraseña que no cumple las reglas) SHALL mostrarse también en español.

#### Scenario: Contraseña incorrecta
- **WHEN** un administrador escribe una contraseña incorrecta y pulsa «Iniciar sesión»
- **THEN** ve un único mensaje «El correo o la contraseña no son correctos.»
