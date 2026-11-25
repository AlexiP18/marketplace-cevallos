## ADDED Requirements

### Requirement: Dashboard solo para talleres activos
El dueño y el personal de un taller SHALL iniciar sesión en el dashboard solo si el taller está activo. Con la contraseña correcta, un taller pendiente, rechazado o suspendido SHALL recibir el motivo. Rechazar o suspender un taller SHALL cerrar las sesiones abiertas de su dueño y su personal, y las operaciones de bodega SHALL exigir un taller activo.

#### Scenario: Taller pendiente
- **GIVEN** un taller registrado que espera aprobación
- **WHEN** su dueño inicia sesión con la contraseña correcta
- **THEN** no entra y ve «Tu taller todavía está en revisión»

#### Scenario: Suspensión con sesión abierta
- **GIVEN** el dueño de un taller activo con sesión iniciada
- **WHEN** el superadministrador suspende el taller
- **THEN** la siguiente petición con esa sesión responde 401 y un nuevo inicio de sesión muestra «Tu taller está suspendido»

### Requirement: Límite de intentos
La API SHALL limitar los intentos de inicio de sesión (contando solo los fallidos, por usuario y origen), restablecimiento de contraseña, registro de clientes y talleres y envío de comprobantes. Los topes globales de registro SHALL contar solo los registros creados. Al superar el límite SHALL responder «Demasiados intentos» sin bloquear a otros usuarios ni orígenes.

#### Scenario: Contraseña equivocada repetida
- **WHEN** alguien intenta 11 veces en 15 minutos iniciar sesión con el mismo usuario
- **THEN** el intento 11 responde «Demasiados intentos. Espera unos minutos e inténtalo de nuevo»; otro usuario, y el mismo usuario desde otro origen, siguen pudiendo entrar
