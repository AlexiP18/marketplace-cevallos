# Gestión de vendedores y almacenistas

## Purpose
Definir el alta y la administración de vendedores desde el panel de Vendure.

## Requirements

### Requirement: Alta guiada desde el administrador
Un superadministrador SHALL poder crear un vendedor mediante un formulario por fases para negocio, datos fiscales, administrador y datos de cobro.

#### Scenario: Registro completo
- **GIVEN** un superadministrador con datos válidos del vendedor
- **WHEN** completa las cuatro fases y envía el formulario
- **THEN** se crean el vendedor, su canal, el acceso administrativo y el perfil asociado

### Requirement: Slug derivado del negocio
El formulario SHALL generar el slug desde el nombre del negocio y SHALL mostrarlo sin permitir foco ni edición directa.

#### Scenario: Cambio del nombre
- **GIVEN** la primera fase abierta
- **WHEN** el administrador cambia el nombre del negocio
- **THEN** el slug visible se actualiza automáticamente

### Requirement: Validación de contacto y enlaces
El formulario SHALL validar correo, números móviles ecuatorianos y redes sociales en el paso donde se escriben; los campos de celular SHALL limitarse a diez dígitos. Instagram, Facebook y TikTok SHALL aceptar el usuario (@tutienda) o el enlace con o sin https de su propia red, y el servidor SHALL guardar el enlace completo. Llegar al último paso MUST NOT enviar el formulario.

#### Scenario: Celular excesivo
- **GIVEN** un campo de celular del formulario
- **WHEN** se introducen más de diez dígitos
- **THEN** el formulario impide conservar un valor de más de diez dígitos

#### Scenario: Enlace de red social inválido
- **GIVEN** un enlace de red social informado
- **WHEN** no es un usuario válido ni una URL HTTP o HTTPS de su red
- **THEN** se indica el error en su campo antes de crear al vendedor

#### Scenario: Usuario con arroba
- **WHEN** el taller escribe «@calzados.andes» en Instagram y registra
- **THEN** se guarda `https://www.instagram.com/calzados.andes`

#### Scenario: Llegar al paso de pagos
- **WHEN** el taller pulsa «Siguiente» en el paso 3
- **THEN** ve el paso de pagos sin mensajes de error

### Requirement: Identidad y correo únicos
El alta SHALL validar la cédula o RUC según el campo fiscal correspondiente y SHALL rechazar un correo de acceso ya registrado.

#### Scenario: Correo existente
- **GIVEN** un correo ya usado por un administrador
- **WHEN** se intenta crear otro vendedor con ese correo
- **THEN** el formulario muestra una advertencia legible y no duplica la cuenta

### Requirement: Identidades fiscales separadas
El formulario SHALL tratar el RUC del negocio y la cédula o RUC del titular de la cuenta como datos distintos.

#### Scenario: Titular vinculado a negocio
- **GIVEN** un RUC válido del negocio y una identificación válida del titular
- **WHEN** se registran en sus campos respectivos
- **THEN** la validación de instituciones financieras no interpreta la identificación del titular como un nuevo RUC institucional

### Requirement: Administración de perfiles
El administrador con permisos SHALL poder listar, consultar y actualizar los perfiles de vendedor de su canal. Solo el superadministrador SHALL poder aprobar, rechazar o suspender perfiles. El administrador de un almacén SHALL poder editar los datos de su propio almacén desde el dashboard. La cuenta de acceso del dueño (nombre, correo y foto) solo SHALL poder cambiarla el propio dueño o el superadministrador.

#### Scenario: Revisión de un perfil
- **GIVEN** un usuario autorizado y un perfil existente
- **WHEN** abre la ficha del vendedor
- **THEN** puede consultar sus datos y ejecutar las transiciones de estado disponibles

#### Scenario: Edición de datos del vendedor
- **GIVEN** un superadministrador y un perfil existente
- **WHEN** edita los datos del negocio, tributarios, administrador o cobro y guarda los cambios
- **THEN** la ficha muestra los datos actualizados y el correo de acceso coincide con la cuenta administradora

#### Scenario: Edición desde «Mi almacén»
- **GIVEN** el dueño de un almacén autenticado en su canal
- **WHEN** edita los datos de su negocio, tributación, cobro o su cuenta de acceso
- **THEN** los cambios se guardan solo en el perfil de ese almacén

#### Scenario: Otro administrador del almacén
- **GIVEN** un administrador adicional del mismo almacén
- **WHEN** intenta cambiar el nombre, el correo o la foto de la cuenta del dueño
- **THEN** la operación se rechaza, aunque sí puede actualizar los datos del negocio

### Requirement: Logo del negocio
El superadministrador SHALL poder seleccionar o subir una imagen como logo al crear o editar un vendedor, y reemplazarla o quitarla posteriormente.

#### Scenario: Cambio del logo
- **GIVEN** un vendedor existente
- **WHEN** el superadministrador selecciona una imagen en la biblioteca de activos y guarda
- **THEN** la imagen aparece como logo en la ficha del vendedor

#### Scenario: Archivo no válido
- **GIVEN** un archivo de la biblioteca que no es una imagen
- **WHEN** se intenta usarlo como logo
- **THEN** la operación se rechaza sin modificar el perfil

### Requirement: Foto personal del administrador del vendedor
El superadministrador SHALL poder seleccionar o quitar la foto personal del administrador al crear o editar un vendedor; esa foto SHALL compartirse con el perfil de la misma cuenta en Vendure.

#### Scenario: Foto de perfil y logo independientes
- **GIVEN** un vendedor con logo del negocio
- **WHEN** se guarda una foto personal para su administrador
- **THEN** la foto aparece en la ficha y el perfil de esa cuenta sin reemplazar el logo del negocio

#### Scenario: Foto de otro canal
- **GIVEN** un administrador que no es superadministrador
- **WHEN** consulta la foto de un vendedor de otro canal
- **THEN** la foto no se muestra

### Requirement: Usuarios de cada almacén
Un administrador del almacén SHALL poder crear, editar y desactivar usuarios asociados únicamente a su canal, con los perfiles Administrador, Bodeguero y Despachador. El titular inicial del almacén SHALL permanecer identificado y no podrá desactivarse desde este apartado. La creación de bodegueros y despachadores no SHALL requerir permisos para administrar administradores del canal.

#### Scenario: Alta de bodeguero
- **GIVEN** un administrador autorizado en el canal de su almacén
- **WHEN** crea un bodeguero con datos y contraseña válidos
- **THEN** se crea una cuenta de Vendure con un rol limitado al canal del almacén y permisos de consulta para catálogo y pedidos

#### Scenario: Alta de despachador
- **GIVEN** un administrador autorizado en el canal de su almacén
- **WHEN** crea un despachador
- **THEN** la cuenta puede consultar pedidos y datos de entrega del canal, sin permisos generales para modificar pedidos ni pagos

#### Scenario: Primer bodeguero del almacén
- **GIVEN** un almacén sin roles de bodeguero ni despachador y su administrador sin permiso para crear administradores
- **WHEN** el administrador crea el primer bodeguero
- **THEN** se crea el rol del bodeguero solo en el canal de ese almacén y la cuenta puede iniciar sesión

#### Scenario: Protección entre almacenes
- **GIVEN** un usuario de un almacén
- **WHEN** intenta editar o desactivar una cuenta de otro almacén
- **THEN** la operación se rechaza

#### Scenario: Desactivación
- **GIVEN** un usuario adicional de un almacén
- **WHEN** un administrador autorizado desactiva su acceso
- **THEN** la cuenta se elimina lógicamente y deja de aparecer entre los usuarios activos

### Requirement: Billeteras digitales del taller
El administrador del taller o el superadministrador SHALL configurar billeteras de una lista fija que incluye DeUna y Peigo, una configuración por billetera, con un QR del canal del taller, un enlace de pago `https`, o ambos. El registro de vendedores SHALL permitir declarar DeUna y Peigo como modalidades; declararlas no habilita el cobro: aceptar billetera digital SHALL deducirse de tener al menos una billetera configurada.

#### Scenario: QR de una billetera no admitida
- **WHEN** se intenta registrar un QR para una billetera fuera de la lista o con un archivo que no es imagen
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Solo enlace de pago
- **WHEN** el taller guarda DeUna con el enlace `https://pagar.deuna.app/cobro/123` y sin QR
- **THEN** la billetera queda configurada y se ofrece al comprador con ese enlace

#### Scenario: Enlace inseguro
- **WHEN** el enlace usa `http`, otro esquema, o incluye usuario y contraseña
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Billetera vacía
- **WHEN** se envía una billetera sin QR ni enlace
- **THEN** el servidor rechaza el cambio con el motivo

#### Scenario: Declarar billeteras en el registro
- **WHEN** el taller elige solo DeUna y Peigo como modalidades y registra
- **THEN** el registro se acepta, el resumen y el dashboard muestran DeUna y Peigo, y el comprador no las ve hasta que se configuren en «Cobros»

### Requirement: Página del taller configurable por el almacén
El administrador del almacén del canal activo SHALL poder configurar el fondo, los colores principal y de acento, el lema, la descripción, el horario y los datos de contacto visibles de la página de su taller. El servidor SHALL validar estos valores y SHALL aceptar como fondo solo imágenes del canal del almacén.

#### Scenario: Personalización válida
- **GIVEN** el administrador de un almacén en su canal
- **WHEN** elige un fondo de la galería, colores y un lema, y guarda
- **THEN** la configuración queda asociada a su perfil y la tienda la recibe en el perfil público del taller

#### Scenario: Valores inválidos o ajenos
- **GIVEN** el administrador de un almacén
- **WHEN** envía un color que no es `#RRGGBB`, un fondo inexistente o una imagen de otro almacén
- **THEN** la operación se rechaza sin guardar cambios

#### Scenario: Usuario sin permiso
- **GIVEN** un bodeguero del almacén
- **WHEN** intenta consultar o guardar la página del taller
- **THEN** la operación se rechaza

### Requirement: Tabla de tallas del taller
El administrador del almacén del canal activo SHALL poder registrar, para cada número de calzado, el largo del pie que calza con su horma, en centímetros o milímetros. El sistema SHALL guardar la medida en milímetros y SHALL rechazar números inválidos o repetidos, largos fuera de 8 a 35 cm y largos que no crezcan con el número.

#### Scenario: Registro en centímetros
- **GIVEN** el administrador del almacén en su canal
- **WHEN** registra el número 38 con 24,3 cm y el 39 con 25,0 cm, y guarda
- **THEN** la tabla queda guardada como 243 mm y 250 mm, asociada a su almacén

#### Scenario: Largo que no crece con el número
- **GIVEN** una tabla con el 38 en 24,3 cm
- **WHEN** el administrador registra el 39 con 20 cm
- **THEN** la tabla se rechaza indicando que el 39 debe medir más que el 38

#### Scenario: Usuario sin permiso
- **GIVEN** un bodeguero del almacén
- **WHEN** intenta consultar o guardar la tabla de tallas
- **THEN** la operación se rechaza

### Requirement: Tabla de tallas de referencia por defecto
Un almacén sin tabla propia SHALL usar una tabla de referencia general, con medidas promedio del 20 al 45, que puede editar y guardar como propia. SHALL poder volver a la tabla de referencia, lo que borra su tabla propia.

#### Scenario: Almacén nuevo
- **GIVEN** un almacén que nunca guardó su tabla de tallas
- **WHEN** abre «Tabla de tallas»
- **THEN** ve la tabla de referencia con el aviso de que son medidas promedio y puede editarla y guardarla

#### Scenario: Volver a la referencia
- **GIVEN** un almacén con tabla propia
- **WHEN** elige volver a la tabla de referencia
- **THEN** su tabla propia se borra y la tienda vuelve a mostrar la referencia para sus productos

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

### Requirement: Productos publicados por taller
La Shop API SHALL informar, sin sesión, cuántos productos publicados tiene cada taller activo. SHALL contar productos activos, visibles en el canal de la tienda, con alguna variante activa allí y de un único taller, igual que el catálogo público. Los talleres sin productos MUST NOT aparecer.

#### Scenario: Conteo coincidente con la página del taller
- **GIVEN** el taller Nike con cinco productos publicados
- **WHEN** la tienda consulta `workshopProductCounts`
- **THEN** recibe `{workshopSlug: "nike", products: 5}`, el mismo total que lista la página del taller

### Requirement: Cuenta secundaria completa
Si el taller agrega una cuenta bancaria secundaria en el registro público, la tienda SHALL exigir institución de la lista, número, nombre del titular y una cédula o RUC válida, y SHALL enviarla con el registro. La tienda MUST NOT descartarla en silencio.

#### Scenario: Cuenta secundaria incompleta
- **GIVEN** la cuenta secundaria marcada y vacía
- **WHEN** el taller pulsa «Completar registro»
- **THEN** ve el error de cada campo de la cuenta secundaria y no se registra

### Requirement: Enlace de cobro de la billetera de su dominio
Al guardar un enlace de cobro nuevo o cambiado de una billetera digital, el sistema SHALL aceptar solo direcciones de los dominios de esa billetera (o sus subdominios). Un enlace ya guardado SHALL conservarse al editar otros datos.

#### Scenario: Enlace de otro sitio
- **WHEN** el taller guarda como enlace de DeUna `https://deuna.app.phishing.com/abc`
- **THEN** se rechaza con la lista de dominios de DeUna

### Requirement: Correo visible del taller
La página pública del taller SHALL mostrar por defecto el correo de administración del perfil como correo de contacto. El administrador del almacén SHALL poder ocultarlo desde «Mi almacén», y la Shop API no SHALL entregarlo cuando está oculto.

#### Scenario: Ocultar el correo
- **GIVEN** el administrador de un almacén
- **WHEN** desactiva «Correo» en la información visible y guarda
- **THEN** `contactEmail` del perfil público es nulo y la página del taller deja de mostrarlo

#### Scenario: Datos ocultos fuera de la API pública
- **GIVEN** un taller que ocultó su dirección, su teléfono y sus redes
- **WHEN** alguien consulta su perfil público por la Shop API
- **THEN** la dirección y el teléfono llegan vacíos y las redes, el WhatsApp y el mapa llegan nulos

### Requirement: Registro público sin assets ajenos ni enumeración de correos
El registro público de talleres no SHALL aceptar un asset existente como logo. Si el correo de la cuenta ya existe, la respuesta pública no SHALL confirmarlo.

#### Scenario: Correo ya usado
- **WHEN** alguien registra un taller desde la tienda con un correo que ya tiene cuenta
- **THEN** el registro no se crea y el mensaje sugiere usar otro correo o recuperar la contraseña, sin decir que el correo existe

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
Una cuenta bancaria (institución y número, sin separadores ni ceros a la izquierda) SHALL pertenecer a un solo taller. El registro y la edición del perfil SHALL rechazar una cuenta de otro taller que no esté rechazado, y el formulario SHALL marcar el campo con ese error. La Shop API no SHALL ofrecer una consulta pública para saber si una cuenta ya es de un taller.

#### Scenario: Cuenta de otro taller
- **GIVEN** Wonderland registró una cuenta del Banco de la Producción
- **WHEN** otro solicitante envía el registro con la misma cuenta escrita con ceros a la izquierda
- **THEN** el número de cuenta muestra «Esta cuenta ya está registrada para otro taller» y no se crea nada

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

### Requirement: Evidencia de cada aceptación
Por cada aceptación, el sistema SHALL guardar la huella SHA-256 del texto, el titular, la hora, la IP, el navegador y una huella de la aceptación. El superadministrador SHALL poder verificarlas en la ficha del taller.

#### Scenario: Revisión del superadministrador
- **WHEN** el superadministrador abre la ficha de un taller registrado desde la tienda
- **THEN** ve las tres aceptaciones con su huella y marcadas como verificadas

### Requirement: Calificación artesanal JNDA única
El N.° de calificación artesanal JNDA, opcional, SHALL pertenecer a un solo taller, comparado sin mayúsculas, espacios ni separadores. El registro y la edición del perfil SHALL rechazar la calificación de otro taller que no esté rechazado, y el formulario SHALL volver al paso 2 con el campo marcado. La Shop API no SHALL ofrecer una consulta pública para saber si una calificación ya es de un taller.

#### Scenario: Calificación de otro taller
- **GIVEN** un taller activo con la calificación «JNDA-0123 45»
- **WHEN** otro solicitante envía el registro con «jnda012345»
- **THEN** el formulario vuelve al paso 2, el campo muestra que la calificación ya está registrada y no se crea nada

### Requirement: Revisión de solicitudes de talleres
El listado de vendedores del superadministrador SHALL mostrar primero las solicitudes pendientes de revisión y después el orden elegido o las más recientes. Rechazar o suspender un taller SHALL pedir el motivo en un modal, con 10 a 1000 caracteres, y el servidor SHALL rechazar la operación sin motivo.

#### Scenario: Solicitud nueva
- **GIVEN** talleres activos y una solicitud recién registrada
- **WHEN** el superadministrador abre Vendedores
- **THEN** la solicitud pendiente aparece en la primera fila

#### Scenario: Rechazo con motivo
- **WHEN** el superadministrador pulsa «Rechazar» e intenta confirmar sin escribir el motivo
- **THEN** el modal pide el motivo y el taller sigue pendiente

### Requirement: Redes sociales en la ficha del vendedor
La ficha del vendedor SHALL mostrar las redes sociales y enlaces en un bloque propio, uno por fila, recortados para que no se desborden y abiertos en una pestaña nueva.

#### Scenario: Enlace largo
- **WHEN** un taller tiene un enlace de Google Maps de 200 caracteres
- **THEN** la ficha lo muestra recortado en su fila, sin cubrir otros datos

### Requirement: Horario de atención por días
El almacén SHALL configurar su horario con un día de inicio y uno final con sus horas de apertura y cierre, y aparte el sábado y el domingo cuando quedan fuera del rango, y los feriados, cada uno abierto con horas o cerrado. El servidor SHALL validarlo y SHALL publicar en la tienda una línea por grupo de días. Un horario en texto libre anterior SHALL conservarse hasta que se reemplace.

#### Scenario: Lunes a viernes y sábado
- **WHEN** el almacén elige lunes a viernes de 08:00 a 17:00, sábado de 09:00 a 13:00, domingo y feriados cerrados
- **THEN** la tienda muestra «Lunes a viernes: 08:00 a 17:00», «Sábado: 09:00 a 13:00», «Domingo: cerrado» y «Feriados: cerrado»

#### Scenario: Cierre antes de la apertura
- **WHEN** el almacén guarda un horario que cierra antes de abrir
- **THEN** se rechaza sin guardar cambios

### Requirement: Tabla de tallas por rangos
El dashboard SHALL mostrar la tabla de tallas en bloques Pequeño (20–26), Mediano (27–36) y Grande (37–45), en dos columnas. Las medidas SHALL verse como texto y editarse solo tras pulsar «Editar» en su bloque, donde SHALL poder agregarse tallas con su medida. Un número escrito en un bloque que no le corresponde SHALL rechazarse.

#### Scenario: Agregar una talla
- **WHEN** el almacén pulsa «Editar» en Grande, agrega el 46 con 29 cm y guarda
- **THEN** la tabla guarda el 46 y el bloque vuelve a mostrarse como texto

### Requirement: Taller con ventas en curso
Mientras un taller tenga una venta en curso (un pedido suyo que espera el pago, o pagado y sin despachar), el superadministrador no SHALL poder suspenderlo ni editar sus datos. El dashboard SHALL mostrar esas acciones bloqueadas, con cuántas ventas hay en curso, y el servidor SHALL rechazarlas. El propio taller SHALL seguir pudiendo editar sus datos.

#### Scenario: Comprador por pagar
- **GIVEN** Wonderland con un pedido que espera el pago
- **WHEN** el superadministrador abre Wonderland en Vendedores
- **THEN** «Suspender» y «Editar datos» están bloqueados, con el aviso «1 venta en curso», y la API rechaza la suspensión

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

### Requirement: Cambio del slug del taller
En «Mi almacén», el administrador del taller SHALL poder regenerar el slug desde el nombre del negocio. El servidor SHALL rechazar un slug con formato inválido, en uso por otro taller (actual o anterior) o igual al código o token de otro canal. Al cambiarlo, el slug anterior SHALL guardarse, el rol del almacén SHALL renombrarse y el código y el token del canal SHALL NOT cambiar. La tienda SHALL redirigir de forma permanente la página de un slug anterior a la del slug actual.

#### Scenario: Nombre nuevo
- **GIVEN** el taller «Taller Desarrollo» con slug `taller-desarrollo`
- **WHEN** cambia el nombre a «Taller Desarrollo Norte», pulsa «Regenerar» y guarda
- **THEN** su página es `/workshops/taller-desarrollo-norte` y `/workshops/taller-desarrollo` redirige a ella

#### Scenario: Slug de otro taller
- **WHEN** el taller intenta usar un slug que otro taller usa o usó antes
- **THEN** se rechaza con «El identificador URL (slug) "…" ya está en uso. Por favor elija otro.»

### Requirement: Guardar los datos del almacén desde la cabecera
En «Mi almacén», el botón «Guardar cambios» SHALL estar en la cabecera de la página y SHALL enviar el formulario de datos del taller.

#### Scenario: Guardar sin bajar
- **WHEN** el administrador cambia un dato y pulsa «Guardar cambios» en la cabecera
- **THEN** los datos se guardan y ve «Datos guardados.»
