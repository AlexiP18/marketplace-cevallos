## ADDED Requirements

### Requirement: Correo para restablecer la contraseña del panel
Cuando un administrador pide restablecer su contraseña, el sistema SHALL enviarle «Restablece tu contraseña del panel de CalzArte», con un botón al inicio de sesión del dashboard que lleva el token en el fragmento de la dirección. El correo SHALL indicar que el enlace vence en una hora y sirve una sola vez.

#### Scenario: Enlace del correo
- **WHEN** Ana, de Taller Uno, pide el enlace
- **THEN** recibe el correo y su botón abre `/dashboard/login#restablecer=<token>`
