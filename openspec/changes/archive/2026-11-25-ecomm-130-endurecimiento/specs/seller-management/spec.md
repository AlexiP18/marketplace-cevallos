## ADDED Requirements

### Requirement: Enlace de cobro de la billetera de su dominio
Al guardar un enlace de cobro nuevo o cambiado de una billetera digital, el sistema SHALL aceptar solo direcciones de los dominios de esa billetera (o sus subdominios). Un enlace ya guardado SHALL conservarse al editar otros datos.

#### Scenario: Enlace de otro sitio
- **WHEN** el taller guarda como enlace de DeUna `https://deuna.app.phishing.com/abc`
- **THEN** se rechaza con la lista de dominios de DeUna
