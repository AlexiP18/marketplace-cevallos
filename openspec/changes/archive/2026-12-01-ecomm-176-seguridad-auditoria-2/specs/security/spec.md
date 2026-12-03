## MODIFIED Requirements

### Requirement: Límite de intentos
La API SHALL limitar los intentos de inicio de sesión (contando solo los fallidos, por usuario y origen), restablecimiento de contraseña, registro de clientes y talleres, envío de comprobantes y cupones. Los topes globales de registro SHALL contar solo los registros creados. Al superar el límite SHALL responder «Demasiados intentos» sin bloquear a otros usuarios ni orígenes.

#### Scenario: Contraseña equivocada repetida
- **WHEN** alguien intenta 11 veces en 15 minutos iniciar sesión con el mismo usuario
- **THEN** el intento 11 responde «Demasiados intentos. Espera unos minutos e inténtalo de nuevo»; otro usuario, y el mismo usuario desde otro origen, siguen pudiendo entrar


## ADDED Requirements

### Requirement: Límite de intentos compartido
Con Redis configurado, los contadores del límite de intentos SHALL compartirse entre los procesos de la API y conservarse tras un reinicio. Si Redis no responde, SHALL aplicarse el límite en memoria.

#### Scenario: Reinicio de la API
- **GIVEN** un comprador con 10 cupones fallidos en la última hora
- **WHEN** la API se reinicia y vuelve a probar un cupón
- **THEN** el intento sigue rechazado con «Demasiados intentos»


### Requirement: Scripts permitidos en la tienda
En producción, la política de seguridad de contenidos de la tienda SHALL permitir solo scripts propios y los del SDK de PayPal.

#### Scenario: Script inyectado de otro dominio
- **WHEN** una página de la tienda intenta cargar un script desde un dominio que no es la tienda ni PayPal
- **THEN** el navegador lo bloquea
