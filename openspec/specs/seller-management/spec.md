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
El formulario SHALL generar el identificador URL (slug) desde el nombre comercial y SHALL recalcularlo completo con cada cambio del nombre: al escribirlo, editarlo en medio, pegarlo o borrarlo. Si el solicitante escribe otro identificador a mano, el formulario SHALL respetarlo hasta que lo vacíe; vacío, SHALL volver a seguir al nombre.

#### Scenario: Cambio del nombre
- **GIVEN** la primera fase abierta con «Calzados Andes» y el identificador «calzados-andes»
- **WHEN** el solicitante escribe «Los » en medio del nombre
- **THEN** el identificador muestra «calzados-los-andes»

#### Scenario: Nombre borrado
- **WHEN** el solicitante borra el nombre comercial
- **THEN** el identificador queda vacío

#### Scenario: Identificador escrito a mano
- **GIVEN** el identificador cambiado a mano a «mi-taller»
- **WHEN** el solicitante cambia el nombre comercial
- **THEN** el identificador sigue en «mi-taller»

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
El dashboard SHALL mostrar la tabla de tallas en un bloque por cada rango de talla visible del taller (los de Precios › «Ajuste por rango de talla»), ordenados y en dos columnas, y un bloque «Otros números» para los números que no caen en ningún rango. Precios SHALL avisar que cada rango tiene su bloque en la Tabla de tallas.

#### Scenario: Rango nuevo
- **GIVEN** un taller que crea el rango Extra Grande 46–50 en Precios
- **WHEN** abre la Tabla de tallas
- **THEN** ve el bloque «Extra Grande (46–50)» y puede cargar del 46 al 50 con un botón

### Requirement: Edición de la tabla de tallas
Las medidas de la tabla de tallas SHALL verse como texto y editarse solo tras pulsar «Editar» en su bloque, donde SHALL poder agregarse tallas con su medida o todos los números del rango de una vez, sin pasar de 40. Un número escrito en un bloque que no le corresponde SHALL rechazarse.

#### Scenario: Agregar una talla
- **WHEN** el almacén pulsa «Editar» en Grande, agrega el 45 con 29 cm y guarda
- **THEN** la tabla guarda el 45 y el bloque vuelve a mostrarse como texto

#### Scenario: Número en otro bloque
- **WHEN** el almacén escribe 47 en «Otros números» con el rango 46–50 creado
- **THEN** la tabla no se guarda y el aviso pide agregarlo en el bloque de Extra Grande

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

### Requirement: Errores del registro a la vista
Al pulsar «Completar registro de almacenista» con campos inválidos, el registro SHALL mostrar un aviso en la esquina superior derecha con cada campo que falla, su paso y su mensaje, y SHALL llevar la pantalla al paso y al primer campo con error, que recibe el foco. Cada error del aviso SHALL llevar a su campo. Un error del servidor sobre un campo SHALL marcar ese campo y llevar a él.

#### Scenario: Error en un paso anterior
- **GIVEN** el RUC inválido en el paso 2
- **WHEN** el solicitante pulsa «Completar registro de almacenista» en el paso 4
- **THEN** ve arriba a la derecha «Revisa 1 campo antes de completar el registro» con «Paso 2 · Registro Único de Contribuyentes (RUC)», y la pantalla muestra el paso 2 con el foco en el RUC

#### Scenario: Identificador en uso
- **WHEN** el servidor responde que el identificador URL ya está en uso
- **THEN** el campo del identificador, en el paso 1, muestra ese mensaje y recibe el foco

### Requirement: Espera tras el límite de intentos del registro
Cuando la API rechaza el registro por el límite de intentos, el formulario SHALL indicar los minutos de espera, SHALL mostrar en el botón de envío una cuenta regresiva y MUST NOT enviar hasta que termine. Los datos del formulario SHALL conservarse.

#### Scenario: Cuarto intento en una hora
- **GIVEN** tres intentos de registro con el mismo correo en la última hora
- **WHEN** el solicitante vuelve a enviar
- **THEN** ve «Demasiados intentos de registro» con los minutos que faltan, el botón dice «Reintentar en» con el tiempo restante y sus datos siguen en el formulario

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

### Requirement: Errores del registro al corregir un campo
En el registro de talleres, al salir de un campo que muestra un error, el formulario SHALL volver a validarlo y SHALL quitar el mensaje si el valor ya es válido. Un campo sin error MUST NOT mostrar errores nuevos al salir de él. Un valor que el servidor rechazó SHALL conservar su error hasta que se cambie.

#### Scenario: Campo corregido
- **GIVEN** «Nombre comercial» muestra «es obligatorio» después de pulsar «Siguiente»
- **WHEN** la persona escribe un nombre y sale del campo
- **THEN** el mensaje desaparece

#### Scenario: Valor rechazado por el servidor
- **GIVEN** el servidor rechazó la calificación JNDA porque es de otro taller
- **WHEN** la persona sale del campo sin cambiar el valor
- **THEN** el error se mantiene

### Requirement: Datos del almacén y del vendedor en pestañas
El formulario de datos del almacén (Mi almacén y la edición del superadministrador) SHALL agrupar sus secciones en pestañas: Negocio, Tributación, Administrador (solo si se puede editar) y Cobros. Al guardar, SHALL enviar los campos de todas las pestañas y, si un campo es inválido, SHALL abrir su pestaña y señalarlo. El detalle del vendedor SHALL mostrar su información en pestañas: Negocio, Tributación, Administrador, Pagos y cuentas, Aceptaciones y Sistema.

#### Scenario: Campo obligatorio en otra pestaña
- **GIVEN** el almacenista está en la pestaña Negocio y el número de la cuenta principal está vacío
- **WHEN** pulsa «Guardar cambios»
- **THEN** se abre la pestaña Cobros con el campo señalado y no se guarda

#### Scenario: Guardar desde una pestaña
- **WHEN** el almacenista cambia el celular del negocio en Negocio y guarda
- **THEN** se guardan también los datos de las otras pestañas sin cambios

#### Scenario: Detalle del vendedor
- **WHEN** el superadministrador abre el detalle de un vendedor
- **THEN** ve la pestaña Negocio y puede pasar a las demás

### Requirement: Vista previa de la página del taller mientras se edita
En «Página en la tienda», en pantallas anchas, la vista previa SHALL seguir el desplazamiento vertical del formulario y SHALL mostrar el horario de atención. Las opciones de «Mostrar en la página» SHALL ser interruptores con un icono y un texto que indique si el dato está visible u oculto.

#### Scenario: Editar abajo del formulario
- **GIVEN** una pantalla de 1280 px de ancho
- **WHEN** el almacenista se desplaza hasta «Mostrar en la página» y apaga «Teléfono»
- **THEN** la vista previa sigue a la vista y deja de mostrar «Llamar»

#### Scenario: Horario
- **WHEN** el almacenista configura lunes a viernes de 08:00 a 17:00
- **THEN** la vista previa muestra «Lunes a viernes: 08:00 a 17:00», y el formulario no repite el resultado en otro bloque

### Requirement: Celular repetido señalado en el registro
Si el servidor rechaza el registro porque un celular ya es de otro taller, el formulario SHALL abrir el paso del celular repetido y SHALL señalar ese campo. El número SHALL compararse por sus últimos nueve dígitos con el celular del negocio, el WhatsApp, el tributario y el del administrador, aunque el mensaje lo escriba con espacios.

#### Scenario: Celular tributario de otro taller
- **GIVEN** el celular tributario 097 465 4654 ya es de otro taller
- **WHEN** la persona pulsa «Completar registro de almacenista»
- **THEN** se abre el paso 2 con el foco en el celular tributario y su mensaje de error

### Requirement: Progreso de la guía de inicio
El dueño de un taller SHALL ver en la barra superior del dashboard el botón «Guía de inicio · N de 8» con los pasos hechos. Cada paso SHALL marcarse según los datos del almacén. El botón SHALL desaparecer cuando los pasos obligatorios estén hechos; el paso del equipo es opcional. La guía SHALL seguir disponible desde «Recorridos». El paso «Prepara tu catálogo» SHALL explicar el bloque «Peso» del producto.

#### Scenario: Primer producto
- **GIVEN** un taller sin variantes y con 3 pasos hechos
- **WHEN** el dueño crea su primera variante y cambia de página
- **THEN** el botón muestra «Guía de inicio · 4 de 8» y la guía marca el paso como hecho

#### Scenario: Usuario del almacén
- **WHEN** un bodeguero entra al dashboard del taller
- **THEN** no ve el botón de la guía

### Requirement: Interruptores en los datos y la página del almacén
Las modalidades de cobro, las billeteras digitales y la cuenta secundaria de Mi almacén SHALL usar interruptores con su texto. En Página en la tienda, sábado, domingo y feriados SHALL abrirse con un interruptor que indique «Abierto» o «Cerrado». La página SHALL permitir cambiar el logo del negocio, SHALL mostrar Guardar página, Restablecer valores y Ver mi página debajo de la vista previa, y MUST NOT ofrecer el enlace al catálogo mayorista.

#### Scenario: Cambiar el logo
- **WHEN** el almacenista elige otro logo en Página en la tienda y guarda
- **THEN** la vista previa y Mi almacén muestran el logo nuevo

### Requirement: Modalidades de cobro reflejan lo guardado
Los interruptores de modalidades de cobro y billeteras SHALL mostrar lo que el taller tiene guardado y SHALL cambiar al pulsarlos. El valor elegido SHALL enviarse al guardar.

#### Scenario: Modalidades del registro
- **GIVEN** un taller registrado con PayPal y transferencia
- **WHEN** abre Mi almacén, pestaña Cobros
- **THEN** esos dos interruptores están activados y «Pago en local» no

### Requirement: Matriz de permisos por perfil
«Usuarios del almacén» SHALL mostrar el personal con su perfil y una matriz de solo lectura con lo que puede hacer cada perfil (Administrador, Bodeguero y Despachador) y cuántas personas lo tienen. La matriz SHALL salir de los mismos permisos con los que el servidor crea los roles y protege las acciones del almacén.

#### Scenario: Perfil de despacho
- **WHEN** el administrador revisa la matriz
- **THEN** el Despachador figura con consulta y despacho, sin bodega ni administración

#### Scenario: Sin roles personalizados
- **WHEN** el administrador revisa la matriz
- **THEN** no puede cambiar permisos desde ella; para cambiar lo que hace una persona, cambia su perfil
