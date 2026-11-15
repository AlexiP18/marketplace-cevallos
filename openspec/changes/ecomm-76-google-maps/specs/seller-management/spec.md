## ADDED Requirements

### Requirement: Ubicación del local en Google Maps
El almacén SHALL poder registrar un enlace opcional a la ubicación de su local en Google Maps. El servidor SHALL aceptar solo enlaces `https` de dominios de Google Maps. Guardar los datos del almacén no SHALL fallar por un logo que no cambió.

#### Scenario: Enlace válido
- **GIVEN** el administrador de un almacén en «Mi almacén»
- **WHEN** guarda un enlace de `maps.app.goo.gl` o `google.com/maps`
- **THEN** el enlace queda guardado en su perfil

#### Scenario: Enlace de otro sitio
- **GIVEN** el administrador de un almacén
- **WHEN** intenta guardar un enlace que no es de Google Maps
- **THEN** se rechaza indicando los dominios permitidos
