## MODIFIED Requirements

### Requirement: Identificador y dirección del taller
El identificador de la tienda SHALL admitir solo letras minúsculas, números y guiones mientras se escribe. La dirección del taller SHALL pedirse como calle principal (obligatoria), número y calle secundaria, y SHALL guardarse unida. El mismo bloque SHALL pedir el enlace de Google Maps del local, opcional; el formulario y el servidor SHALL aceptar solo enlaces https de Google Maps.

#### Scenario: Identificador con espacios y tildes
- **WHEN** el solicitante escribe «Calzados Los Ándes» en el identificador
- **THEN** el campo muestra «calzados-los-andes»

#### Scenario: Enlace de Google Maps del local
- **WHEN** el solicitante pega «https://maps.app.goo.gl/AbC123» en «Ubicación en Google Maps» y envía el registro
- **THEN** el perfil guarda ese enlace en sus redes y la página del taller lo muestra

#### Scenario: Enlace de otro sitio
- **WHEN** el solicitante escribe «https://example.com/maps» en «Ubicación en Google Maps»
- **THEN** el campo muestra el error y el paso 1 no avanza

## ADDED Requirements

### Requirement: Guía de bienvenida del almacenista
La primera vez que el dueño de un taller entra al dashboard de su taller, SHALL abrirse una guía de ocho pasos con un enlace a la página de cada paso. SHALL NOT abrirse al superadministrador, a los usuarios del almacén ni a los dueños que ya habían iniciado sesión antes del cambio. Cerrarla con «Terminar» o «No volver a mostrar» SHALL guardarse en el servidor.

#### Scenario: Primer ingreso del dueño
- **GIVEN** un taller aprobado cuyo dueño nunca cerró la guía
- **WHEN** el dueño inicia sesión
- **THEN** se abre «Bienvenido a <taller>» en el paso 1 de 8, «Revisa los datos de tu almacén»

#### Scenario: Guía terminada
- **WHEN** el dueño pulsa «Terminar» en el paso 8
- **THEN** la guía no vuelve a abrirse sola, y «Guía de inicio» en Mi almacén la abre de nuevo

#### Scenario: Ver más tarde
- **WHEN** el dueño pulsa «Ver más tarde» o el enlace de un paso
- **THEN** la guía se cierra y vuelve a abrirse en el siguiente inicio de sesión

#### Scenario: Usuario del almacén
- **WHEN** un despachador del taller inicia sesión
- **THEN** la guía no se abre
