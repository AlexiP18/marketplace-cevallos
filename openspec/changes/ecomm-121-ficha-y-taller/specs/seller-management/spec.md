## ADDED Requirements

### Requirement: Correo visible del taller
La página pública del taller SHALL mostrar por defecto el correo de administración del perfil como correo de contacto. El administrador del almacén SHALL poder ocultarlo desde «Mi almacén», y la Shop API no SHALL entregarlo cuando está oculto.

#### Scenario: Ocultar el correo
- **GIVEN** el administrador de un almacén
- **WHEN** desactiva «Correo» en la información visible y guarda
- **THEN** `contactEmail` del perfil público es nulo y la página del taller deja de mostrarlo
