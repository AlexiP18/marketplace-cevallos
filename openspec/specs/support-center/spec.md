# support-center Specification

## Purpose
Centro de «Ayuda y soporte»: preguntas frecuentes para compradores y talleres, y contactos de soporte técnico, publicados en la tienda y el dashboard y administrados por el superadministrador.

## Requirements

### Requirement: Preguntas frecuentes por público
La plataforma SHALL guardar preguntas frecuentes para compradores o para talleres, con tema, orden y estado publicada u oculta. La tienda SHALL mostrar las preguntas publicadas de compradores y de talleres, agrupadas por tema y en el orden definido. El dashboard de los almacenes no SHALL mostrar «Ayuda y soporte»: esa sección es del superadministrador. Las preguntas ocultas no SHALL mostrarse fuera del editor.

#### Scenario: Pregunta oculta
- **GIVEN** una pregunta para compradores marcada como oculta
- **WHEN** un visitante abre «Ayuda y soporte» en la tienda
- **THEN** no la ve, y sí ve las demás publicadas agrupadas por tema

#### Scenario: Menú del almacén
- **WHEN** el administrador de un almacén abre el dashboard
- **THEN** no ve «Ayuda y soporte» en el menú, y la ruta `/support` le indica que la sección no está disponible

### Requirement: Contactos de soporte técnico
La plataforma SHALL guardar un correo, un teléfono de Ecuador (celular o fijo), un WhatsApp (celular de Ecuador) y un horario de soporte técnico. La tienda SHALL mostrarlos con enlaces de correo, llamada y WhatsApp. Sin correo, teléfono ni WhatsApp, la tienda no SHALL mostrar la sección de soporte.

#### Scenario: Contactos configurados
- **GIVEN** el correo `soporte@calzarte.ec`, el teléfono `03 274 1234` y el WhatsApp `096 264 6958`
- **WHEN** un visitante abre «Ayuda y soporte»
- **THEN** ve los enlaces `mailto:`, `tel:+59332741234` y `https://wa.me/593962646958`

#### Scenario: Datos inválidos
- **WHEN** el superadministrador guarda un correo sin dominio o un teléfono que no es de Ecuador
- **THEN** el servidor rechaza el cambio con el motivo

### Requirement: Edición reservada al superadministrador
Solo el superadministrador SHALL crear, editar, ocultar, ordenar y borrar preguntas, y guardar los contactos. El servidor SHALL comprobarlo aunque se llame a la API directamente.

#### Scenario: Almacén intenta editar
- **WHEN** el administrador de un almacén intenta crear una pregunta o guardar los contactos por la API
- **THEN** la API responde que no está autorizado

### Requirement: Contactos de soporte con máscara y horario de una lista
Teléfono y WhatsApp de soporte SHALL tener máscara con máximo de dígitos: 10 para un celular y 9 para un fijo; el WhatsApp SHALL ser un celular. El horario SHALL elegirse con el día de inicio, el de fin y las horas de apertura y cierre, y el servidor SHALL rechazar otro texto.

#### Scenario: Horario de lunes a viernes
- **WHEN** el superadministrador elige lunes, viernes, 08:00 y 17:00
- **THEN** la tienda muestra «Lunes a viernes, 08:00 a 17:00»

### Requirement: Búsqueda y temas en las preguntas frecuentes
La página de ayuda SHALL buscar en las preguntas y en sus respuestas sin distinguir mayúsculas ni tildes, resaltar lo encontrado y filtrar por tema, con la cantidad de preguntas de cada uno. Cada pregunta SHALL tener una dirección propia que la abre. Sin resultados, la página SHALL ofrecer limpiar la búsqueda.

#### Scenario: Buscar sin tilde
- **WHEN** un comprador busca «ENVIO»
- **THEN** ve «¿Cuánto cuesta el envío?» con la palabra resaltada

#### Scenario: Enlace a una pregunta
- **GIVEN** un comprador que recibió el enlace de una pregunta
- **WHEN** lo abre
- **THEN** la página de ayuda llega a esa pregunta con su respuesta abierta
