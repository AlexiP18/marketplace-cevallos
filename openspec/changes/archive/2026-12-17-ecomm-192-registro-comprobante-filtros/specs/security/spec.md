## MODIFIED Requirements

### Requirement: Límite de intentos
La API SHALL limitar los intentos de inicio de sesión (contando solo los fallidos, por usuario y origen), restablecimiento de contraseña, registro de clientes y talleres, envío de comprobantes y cupones. Los topes globales de registro SHALL contar solo los registros creados. Al superar el límite SHALL responder «Demasiados intentos» sin bloquear a otros usuarios ni orígenes. La respuesta SHALL indicar cuántos minutos faltan para el siguiente intento admitido y SHALL llevar los segundos en `extensions.retryAfterSeconds`; si la espera no se puede calcular, SHALL decir «Espera unos minutos».

#### Scenario: Contraseña equivocada repetida
- **WHEN** alguien intenta 11 veces en 15 minutos iniciar sesión con el mismo usuario
- **THEN** el intento 11 responde «Demasiados intentos. Espera N minutos e inténtalo de nuevo», con N los minutos hasta que vence el primer fallo; otro usuario, y el mismo usuario desde otro origen, siguen pudiendo entrar

#### Scenario: Espera del registro de talleres
- **GIVEN** tres intentos de registro con el mismo correo a los 0, 10 y 20 minutos
- **WHEN** a los 30 minutos llega un cuarto intento
- **THEN** la API responde «Demasiados intentos. Espera 30 minutos e inténtalo de nuevo» con `retryAfterSeconds` 1800
