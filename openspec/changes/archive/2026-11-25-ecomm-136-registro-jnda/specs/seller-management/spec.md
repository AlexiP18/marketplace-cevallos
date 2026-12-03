## ADDED Requirements

### Requirement: Calificación artesanal JNDA única
El N.° de calificación artesanal JNDA, opcional, SHALL pertenecer a un solo taller, comparado sin mayúsculas, espacios ni separadores. El registro y la edición del perfil SHALL rechazar la calificación de otro taller que no esté rechazado, y el registro SHALL avisarlo en el campo al pasar del paso 2.

#### Scenario: Calificación de otro taller
- **GIVEN** un taller activo con la calificación «JNDA-0123 45»
- **WHEN** otro solicitante escribe «jnda012345» y pulsa «Siguiente» en el paso 2
- **THEN** el campo muestra que la calificación ya está registrada y no avanza

## MODIFIED Requirements

### Requirement: Consentimiento verificable en el registro de talleres
Al completar el registro, el solicitante SHALL aceptar en orden los términos y condiciones, el tratamiento de datos personales y el acuerdo de uso de datos (paginado), cada uno después de leerlo hasta el final. Sin las tres aceptaciones vigentes, el servidor SHALL rechazar el registro. Si no acepta, el formulario SHALL borrarse y la tienda SHALL volver al inicio.

#### Scenario: Aceptación de los tres documentos
- **WHEN** el solicitante acepta los tres documentos y completa el registro
- **THEN** el taller queda pendiente de aprobación y el superadministrador ve tres aceptaciones verificadas; la pantalla final no muestra las huellas

#### Scenario: Rechazo de un documento
- **WHEN** el solicitante pulsa «No acepto» y lo confirma
- **THEN** los datos del formulario se borran, vuelve al inicio y no se crea nada

#### Scenario: Texto distinto del vigente
- **WHEN** el registro llega con la huella de una versión anterior de un documento
- **THEN** se rechaza y pide recargar y aceptar de nuevo
