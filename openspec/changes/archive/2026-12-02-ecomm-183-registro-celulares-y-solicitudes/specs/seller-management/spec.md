## ADDED Requirements

### Requirement: Celular único entre talleres
Los celulares del taller (negocio, contacto tributario, administrador y WhatsApp), comparados solo por sus dígitos, SHALL pertenecer a un solo taller. El registro y la edición del perfil SHALL rechazar un celular de otro taller que no esté rechazado. Dentro del mismo taller un celular SHALL poder repetirse, y al editar SHALL comprobarse solo los celulares que cambian.

#### Scenario: Celular de otro taller
- **GIVEN** un taller activo con el celular 096 264 6958
- **WHEN** otro solicitante se registra con 0962646958 como WhatsApp
- **THEN** el registro se rechaza con «El celular 0962646958 ya está registrado para otro taller. Usa otro número.» y no se crea nada

#### Scenario: Celular de un taller rechazado
- **GIVEN** un taller rechazado con ese celular
- **WHEN** otro solicitante se registra con el mismo celular
- **THEN** el registro continúa

### Requirement: Responsable nombrado una vez en los textos legales
Los términos y condiciones, la política de tratamiento de datos, el consentimiento y el acuerdo de uso de datos SHALL nombrar al responsable como «Gobierno Autónomo Descentralizado Municipal del Cantón Cevallos (GAD Municipal de Cevallos)» y SHALL NOT usar «en adelante» para definir su sigla. Cambiar el texto de un documento SHALL subir su versión.

#### Scenario: Documento 3 de 3
- **WHEN** el solicitante abre el acuerdo de uso de datos en `/seller-registration`
- **THEN** empieza con «El Gobierno Autónomo Descentralizado Municipal del Cantón Cevallos (GAD Municipal de Cevallos) pone…» sin «en adelante»

### Requirement: Aviso de solicitudes de registro pendientes
El dashboard del superadministrador SHALL mostrar un modal con las solicitudes de registro que esperan aprobación: al entrar, una vez por inicio de sesión, y cuando llega una solicitud nueva con el dashboard abierto. Cada solicitud SHALL enlazar a su ficha, y el modal SHALL ofrecer «Más tarde» e «Ir a Vendedores». Los administradores de almacén SHALL NOT recibirlo.

#### Scenario: Entrada con solicitudes pendientes
- **GIVEN** 5 solicitudes pendientes
- **WHEN** el superadministrador inicia sesión
- **THEN** ve «Hay 5 solicitudes de registro por aprobar» con las más recientes, y no lo vuelve a ver al recargar en la misma sesión

#### Scenario: Solicitud nueva con el dashboard abierto
- **WHEN** un taller se registra desde la tienda mientras el superadministrador trabaja en el dashboard
- **THEN** en menos de 15 segundos ve «Nueva solicitud de registro» y la tabla de Vendedores se actualiza

### Requirement: Solicitudes pendientes resaltadas en Vendedores
En la tabla de Vendedores, las filas de talleres pendientes de aprobación SHALL tener un fondo y un borde de aviso, y SHALL conservar la etiqueta «Pendiente de aprobación» con un icono, para no depender solo del color.

#### Scenario: Tabla con solicitudes pendientes
- **WHEN** el superadministrador abre Vendedores
- **THEN** las filas pendientes se distinguen por el fondo y por su etiqueta
