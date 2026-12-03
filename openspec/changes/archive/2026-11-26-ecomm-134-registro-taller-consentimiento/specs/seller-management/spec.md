## ADDED Requirements

### Requirement: Registro privado para talleres de Cevallos
El registro de talleres SHALL informar, con un aviso fijo y un modal al entrar, que por ahora está reservado a fabricantes y locales del cantón Cevallos. Los términos y condiciones SHALL incluir esa declaración, y el superadministrador SHALL verificarla al aprobar.

#### Scenario: Primera visita al registro
- **WHEN** alguien abre el registro de talleres
- **THEN** ve el aviso «Registro privado para talleres de Cevallos» y puede continuar o volver al inicio

### Requirement: Identificador y dirección del taller
El identificador de la tienda SHALL admitir solo letras minúsculas, números y guiones mientras se escribe. La dirección del taller SHALL pedirse como calle principal (obligatoria), número y calle secundaria, y SHALL guardarse unida.

#### Scenario: Identificador con espacios y tildes
- **WHEN** el solicitante escribe «Calzados Los Ándes» en el identificador
- **THEN** el campo muestra «calzados-los-andes»

### Requirement: Cuenta bancaria única entre talleres
Una cuenta bancaria (institución y número, sin separadores ni ceros a la izquierda) SHALL pertenecer a un solo taller. El registro y la edición del perfil SHALL rechazar una cuenta de otro taller que no esté rechazado, y el paso 4 del registro SHALL avisarlo en el campo antes de mostrar los documentos legales.

#### Scenario: Cuenta de otro taller
- **GIVEN** Wonderland registró una cuenta del Banco de la Producción
- **WHEN** otro solicitante escribe la misma cuenta con ceros a la izquierda
- **THEN** el número de cuenta muestra «Esta cuenta ya está registrada para otro taller» y no se crea nada

### Requirement: Consentimiento verificable en el registro de talleres
Al completar el registro, el solicitante SHALL aceptar en orden los términos y condiciones, el tratamiento de datos personales y el acuerdo de uso de datos (paginado), cada uno después de leerlo hasta el final. Sin las tres aceptaciones vigentes, el servidor SHALL rechazar el registro. Si no acepta, el formulario SHALL borrarse y la tienda SHALL volver al inicio.

#### Scenario: Aceptación de los tres documentos
- **WHEN** el solicitante acepta los tres documentos y completa el registro
- **THEN** el taller queda pendiente de aprobación, recibe la constancia con las huellas y el superadministrador ve tres aceptaciones verificadas

#### Scenario: Rechazo de un documento
- **WHEN** el solicitante pulsa «No acepto» y lo confirma
- **THEN** los datos del formulario se borran, vuelve al inicio y no se crea nada

#### Scenario: Texto distinto del vigente
- **WHEN** el registro llega con la huella de una versión anterior de un documento
- **THEN** se rechaza y pide recargar y aceptar de nuevo

### Requirement: Evidencia de cada aceptación
Por cada aceptación, el sistema SHALL guardar la huella SHA-256 del texto, el titular, la hora, la IP, el navegador y una huella de la aceptación. El superadministrador SHALL poder verificarlas en la ficha del taller.

#### Scenario: Revisión del superadministrador
- **WHEN** el superadministrador abre la ficha de un taller registrado desde la tienda
- **THEN** ve las tres aceptaciones con su huella y marcadas como verificadas
