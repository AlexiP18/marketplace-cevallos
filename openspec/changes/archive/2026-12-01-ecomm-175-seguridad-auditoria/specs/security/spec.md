## ADDED Requirements

### Requirement: Tienda solo para clientes
La Shop API SHALL rechazar el inicio de sesión de un usuario que sea administrador, sea superadministrador, de un taller o personal de bodega, con el error genérico de credenciales, sin importar el estado del taller.

#### Scenario: Taller bloqueado
- **GIVEN** el administrador de un taller bloqueado por 3 strikes
- **WHEN** inicia sesión en la Shop API con su contraseña correcta
- **THEN** recibe el error genérico y no obtiene una sesión que sirva en el dashboard

### Requirement: Sesiones al cambiar la contraseña del cliente
Al restablecer la contraseña de un cliente SHALL cerrarse todas sus sesiones. Al cambiarla desde su perfil SHALL cerrarse las demás y conservarse la actual. Un cliente bloqueado o suspendido SHALL poder restablecerla, sin quedar con sesión.

#### Scenario: Sesión robada
- **GIVEN** un cliente con sesión abierta en otro dispositivo
- **WHEN** cambia la contraseña desde «Mi perfil»
- **THEN** la sesión del otro dispositivo deja de servir y la suya sigue activa

### Requirement: Límite de intentos de cupones
Aplicar un cupón SHALL admitir como máximo 10 códigos fallidos por hora y sesión. El mensaje SHALL ser el mismo si el código no existe o si no aplica al pedido.

#### Scenario: Diccionario de códigos
- **WHEN** un comprador prueba 11 códigos inválidos en una hora
- **THEN** el undécimo intento se rechaza con «Demasiados intentos» sin consultar el código
