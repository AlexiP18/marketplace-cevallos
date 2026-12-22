# storefront-shopping Specification

## Purpose
Ofrecer descubrimiento, selección y compra accesible de calzado real en el marketplace de Cevallos.

## Requirements

### Requirement: Navegación de marketplace
El storefront SHALL ofrecer búsqueda y acceso a catálogo, categorías, favoritos, cuenta y carrito en escritorio y móvil. Las categorías y productos publicados SHALL proceder de la API, sin inventar promociones, opiniones o existencias.

#### Scenario: Compra desde móvil
- **WHEN** un comprador abre la tienda en una pantalla estrecha
- **THEN** encuentra la búsqueda y el catálogo, puede abrir la navegación y no necesita desplazamiento horizontal para comprar

### Requirement: Español principal y continuidad de idiomas
El storefront SHALL abrir por defecto en español y conservar las rutas y traducciones de inglés y alemán. Los formularios, errores y pasos de compra SHALL mantener claves equivalentes entre idiomas y formatos apropiados para la región. El registro de vendedores, sus validaciones, la tarjeta de solicitud registrada, los estados de carga y las etiquetas accesibles SHALL mostrarse en el idioma seleccionado, sin texto fijo en español o inglés.

#### Scenario: Cambio de idioma
- **WHEN** el comprador cambia entre español, inglés y alemán
- **THEN** conserva una ruta válida y ve los controles y mensajes del idioma seleccionado

#### Scenario: Registro de vendedor en otro idioma
- **WHEN** un visitante abre el registro de vendedores en inglés o alemán, avanza por sus pasos y envía datos inválidos
- **THEN** la página, los pasos, los mensajes de validación y el resultado de la solicitud aparecen en ese idioma, y la validación del RUC sigue las mismas reglas que en español

### Requirement: Favoritos locales sin información comercial obsoleta
El comprador SHALL poder guardar y retirar productos y abrir su selección en este dispositivo. La persistencia SHALL validar sus datos y no conservar precios ni stock como información vigente. Si el almacenamiento se bloquea, la interacción SHALL seguir funcionando durante la sesión.

#### Scenario: Datos locales alterados
- **WHEN** el almacenamiento contiene JSON inválido o entradas incompletas
- **THEN** la tienda sigue operativa y descarta las entradas inválidas sin renderizar enlaces externos

### Requirement: Feedback accesible y voluntario
Las interacciones SHALL ofrecer confirmación visual, foco visible y etiquetas comprensibles. Las animaciones SHALL respetar movimiento reducido. Los sonidos SHALL estar activados inicialmente, apagarse solo por elección del comprador y no reemplazar ni bloquear mensajes o acciones si falla el audio.

#### Scenario: Añadir un par con sonido desactivado
- **GIVEN** el comprador desactivó los sonidos
- **WHEN** el backend confirma que un par se añadió al carrito
- **THEN** se muestra la confirmación visual sin reproducir audio

#### Scenario: Primera visita
- **WHEN** un comprador abre la tienda por primera vez
- **THEN** el control de sonido aparece activado

### Requirement: Compra con autoridad del backend
La selección de variante, carrito y checkout SHALL conservar validación de stock, precios, reservas, envío y pago en Vendure. El frontend no SHALL aprobar una compra ni extender una reserva por su estado visual.

#### Scenario: Variante agotada
- **WHEN** el comprador selecciona una variante agotada o el servidor rechaza añadirla
- **THEN** se impide añadirla o se muestra el error del servidor, sin confirmar éxito visual o sonoro

### Requirement: Marca oficial e icono de la tienda
La tienda SHALL mostrar los logos oficiales de CalzArte en cabecera y pie, conservando proporciones, colores y legibilidad en ambos temas. El icono del sitio SHALL derivarse del símbolo de caja completo y las imágenes de marca SHALL tener un nombre accesible.

#### Scenario: Marca en pantalla estrecha
- **WHEN** un comprador abre la tienda en móvil o cambia de tema
- **THEN** reconoce la marca sin deformaciones ni desbordamiento horizontal y conserva los controles de navegación

#### Scenario: Icono de la tienda
- **WHEN** el navegador solicita el icono de la tienda o su imagen para pantalla de inicio
- **THEN** obtiene el símbolo de caja en un formato compatible sin recortes

### Requirement: Catálogo técnico y curvas
La tienda SHALL ofrecer catálogo técnico con filtros y modo de compra sincronizados en URL, asistente de talla orientativo y selección por pares o curvas de 6/12, validando existencias y precios en el servidor.

#### Scenario: Historial y enlace compartido
- **WHEN** el comprador cambia talla, material, suela, taller o modo y vuelve mediante el historial
- **THEN** la vista restaura los filtros y permite compartir la misma selección sin recargar el documento

#### Scenario: Curva superior a existencias
- **WHEN** una cantidad solicitada supera el saldo o cambia el stock durante la compra
- **THEN** se bloquea la selección local o se muestra el rechazo del servidor, sin declarar éxito o reserva inexistentes

#### Scenario: Disponibilidad antes de paginar
- **WHEN** el comprador solicita solo variantes disponibles y consulta una página del catálogo
- **THEN** la selección y su total usan el saldo vendible actual en perchas del canal, descontando reservas y respetando el umbral de venta, aunque el indicador de búsqueda esté desactualizado

### Requirement: Presentación verificable y demo aislada
Las métricas, atributos y verificaciones SHALL reflejar datos publicados. La demo SHALL identificarse y limitarse a previsualización sin operaciones comerciales reales. Sonido/háptica SHALL ser voluntarios y los controles táctiles alcanzar 44 píxeles.

#### Scenario: API no disponible en producción
- **WHEN** falla la consulta en producción
- **THEN** se informa del fallo y se permite reintentar sin sustituir datos comerciales por inventario ficticio

### Requirement: Carrito multi taller y comprobante del comprador
El carrito SHALL agrupar líneas por taller y mostrar vigencia de reservas usando vencimiento del servidor. Tras reservar, el checkout SHALL mostrar para cada taller su importe exacto, sus códigos QR de billeteras digitales y sus datos de transferencia. El comprador SHALL subir un comprobante por taller con el importe de ese taller. Cada comprobante SHALL guardarse de forma privada solo para pedidos propios pendientes y nunca aprobar el pago por su carga.

#### Scenario: Comprobante ajeno o archivo inválido
- **WHEN** se adjunta un archivo inválido o se intenta acceder al pedido de otra sesión
- **THEN** el servidor rechaza la operación sin modificar el pago ni registrar el archivo

#### Scenario: Carrito con dos talleres
- **WHEN** el comprador reserva un carrito con productos de dos talleres y elige pagar por QR o transferencia
- **THEN** ve el QR y el importe de cada taller y cada comprobante queda pendiente solo en el pedido de su taller

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C. Mayorista B2B SHALL estar disponible solo con un RUC válido registrado y SHALL mostrar el catálogo técnico y curvas de 6/12 pares para cotizar por WhatsApp. MUST NOT mostrar precios ni agregar curvas al carrito, y SHALL avisar que los precios se negocian con cada taller. El selector SHALL cambiar la vista conservando idioma, carrito y parámetros de URL sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b y un RUC registrado obtiene la vista mayorista técnica

#### Scenario: Sin RUC registrado
- **GIVEN** un visitante sin sesión o un cliente con solo su cédula registrada
- **WHEN** abre el inicio o una dirección con modo=b2b
- **THEN** no ve el selector de Mayorista B2B, y con modo=b2b ve el inicio al detal con un aviso para iniciar sesión o registrar su RUC

#### Scenario: Buscar en Mayorista B2B
- **GIVEN** el catálogo mayorista en pantalla
- **WHEN** el comprador busca «bota» en el buscador del encabezado, que muestra el distintivo B2B
- **THEN** sigue en el catálogo mayorista con los modelos que coinciden y los filtros que tenía

#### Scenario: Cotizar una curva
- **GIVEN** el modo Mayorista B2B, un cliente con sesión y RUC válido, y una curva de 6 pares armada
- **WHEN** el comprador pulsa «Cotizar curva por WhatsApp»
- **THEN** se abre WhatsApp con el taller y un mensaje con la imagen, las tallas con sus pares y el total de pares, sin precios, y no se agrega nada al carrito

#### Scenario: Sin precios en Mayorista B2B
- **WHEN** el comprador abre el catálogo mayorista
- **THEN** ve el aviso de que los precios se negocian con cada taller, cada tarjeta dice «Precio mayorista: se negocia con el taller» y no aparece ningún importe

#### Scenario: Compra mayorista por la API
- **WHEN** un cliente llama a `addWholesaleItemsToOrder`
- **THEN** el servidor la rechaza indicando que las compras al por mayor se cotizan por WhatsApp y que se compra en «Compra al detal»

### Requirement: Talleres y sus productos
La tienda SHALL ofrecer un listado de los talleres activos y una página por taller con su perfil público (logo, dirección, teléfono, WhatsApp, redes y sitio web) y sus productos publicados, con los filtros, el orden y la paginación de la búsqueda. La ficha de producto SHALL indicar el taller y enlazar a su página. Los enlaces de contacto SHALL construirse solo con teléfonos y URLs `https` válidos.

#### Scenario: Conocer un taller
- **GIVEN** un taller activo con productos publicados
- **WHEN** el comprador abre su página desde el listado de talleres
- **THEN** ve su perfil y únicamente los productos de ese taller, y puede filtrarlos y ordenarlos

#### Scenario: Del producto al taller
- **WHEN** el comprador abre la ficha de un producto
- **THEN** ve el nombre del taller y un enlace a su página

#### Scenario: Taller inexistente o inactivo
- **WHEN** se abre la página de un slug inexistente o de un taller no activo
- **THEN** la tienda responde «no encontrado»

### Requirement: Página del taller personalizada
La página de un taller SHALL aplicar el fondo, los colores y la información que el taller configuró, con texto de contraste suficiente sobre el fondo. SHALL mostrar solo los datos de contacto que el taller decidió publicar. El listado de talleres SHALL mostrar el fondo y el lema de cada uno. Un taller sin personalización SHALL verse con el diseño por defecto. La tienda SHALL descartar un fondo que no sea un degradado, un color o un patrón SVG en `data:`.

#### Scenario: Taller personalizado
- **GIVEN** un taller activo con fondo degradado, colores, lema, descripción y horario
- **WHEN** el comprador abre su página
- **THEN** la cabecera muestra ese fondo y los colores, junto con el lema, la descripción y el horario

#### Scenario: Contactos ocultos
- **GIVEN** un taller que ocultó sus redes sociales
- **WHEN** el comprador abre su página
- **THEN** ve el teléfono y WhatsApp, pero no los enlaces a redes ni al sitio web

#### Scenario: Taller sin personalización
- **GIVEN** un taller que nunca configuró su página
- **WHEN** el comprador abre su página
- **THEN** se muestra el diseño por defecto con todos sus datos de contacto válidos

### Requirement: Compra solo para clientes registrados
Solo un cliente con sesión iniciada SHALL poder agregar productos al carrito desde la tienda, completar el checkout y pagar. Vendure SHALL rechazar la compra como invitado. Sin sesión, o con una sesión vencida, la tienda SHALL mostrar un aviso para iniciar sesión o registrarse que regrese a la misma página, sin modificar el carrito ni mostrar una página de error.

#### Scenario: Agregar al carrito sin sesión
- **GIVEN** un visitante sin sesión en la ficha de un producto o en el catálogo mayorista
- **WHEN** intenta agregar un producto al carrito
- **THEN** ve el aviso para iniciar sesión o crear una cuenta y el carrito no cambia

#### Scenario: Sesión vencida
- **GIVEN** un visitante cuyo token de sesión venció
- **WHEN** pulsa «Agregar al carrito» en la ficha
- **THEN** ve el aviso para iniciar sesión, no «No pudimos mostrar esta página»

#### Scenario: Volver después de iniciar sesión
- **GIVEN** un visitante que abrió el aviso desde la ficha de un producto
- **WHEN** inicia sesión desde el aviso
- **THEN** vuelve a esa ficha con las opciones elegidas y puede agregar el producto al carrito

#### Scenario: Compra como invitado por API
- **GIVEN** un carrito sin sesión
- **WHEN** se intenta asignar un cliente con nombre y correo o pasar al pago
- **THEN** Vendure rechaza la operación y el pedido no reserva stock

### Requirement: Teléfono del cliente con formato de Ecuador
El teléfono del cliente SHALL ser obligatorio al registrarse y no SHALL poder borrarse al actualizar la cuenta. SHALL ser un celular de Ecuador de 10 dígitos que empiece con `09`, y el servidor SHALL guardarlo con el formato `09X XXX XXXX`. El registro y «Mi cuenta» SHALL formatear el número mientras se escribe.

#### Scenario: Celular válido
- **GIVEN** un visitante en el registro de clientes
- **WHEN** escribe `0962646958` y crea la cuenta
- **THEN** el campo muestra `096 264 6958` y el cliente queda guardado con ese teléfono

#### Scenario: Número inválido
- **GIVEN** un registro con el teléfono `+1 (555) 000-0000` o con menos de 10 dígitos
- **WHEN** se envía desde la tienda o directamente a la API
- **THEN** se rechaza con un mensaje que indica el formato `096 264 6958` y no se crea la cuenta

#### Scenario: Sin teléfono
- **WHEN** el visitante deja el teléfono vacío al registrarse, o un cliente intenta borrarlo de su cuenta
- **THEN** se rechaza con el mensaje de que el celular es obligatorio

### Requirement: Consulta por WhatsApp desde las tarjetas de producto
Las tarjetas de producto SHALL ofrecer consultar por WhatsApp al taller dueño, con un mensaje que nombre el producto e incluya su enlace. SHALL usarse el WhatsApp o el celular de Ecuador del taller, y no SHALL mostrarse el botón si el taller lo ocultó, si no tiene un número válido o si el producto no tiene un único taller activo.

#### Scenario: Consulta desde el listado
- **GIVEN** un producto de un taller activo con WhatsApp
- **WHEN** el comprador pulsa «Consultar por WhatsApp» en su tarjeta
- **THEN** se abre WhatsApp con ese taller y un mensaje con el nombre y el enlace del producto

#### Scenario: WhatsApp oculto
- **GIVEN** un taller que ocultó su WhatsApp en su página de la tienda
- **WHEN** se muestran sus productos
- **THEN** sus tarjetas no muestran el botón

#### Scenario: Producto sin un único taller activo
- **GIVEN** un producto cuyo taller está suspendido, o que pertenece a más de un taller
- **WHEN** se muestra su tarjeta
- **THEN** la tarjeta no muestra el botón de WhatsApp

### Requirement: Recordatorio de medir el pie con la tabla del taller
Al elegir el número de calzado, la tienda SHALL recordar medir el pie, porque cada taller usa su propia horma. SHALL mostrar el largo de cada número según la tabla del taller dueño y ofrecer una ayuda que recomiende el número a partir del pie medido. Si el taller no publicó su tabla, SHALL usar la tabla de referencia general y rotularla como medidas promedio.

#### Scenario: Taller con tabla
- **GIVEN** un producto de un taller con tabla de tallas
- **WHEN** el comprador elige el número
- **THEN** ve el recordatorio y el largo en cm de cada número, y la ayuda le recomienda el menor número que alcanza su pie

#### Scenario: Taller sin tabla propia
- **GIVEN** un producto de un taller que no publicó su tabla de tallas
- **WHEN** el comprador elige el número
- **THEN** ve el recordatorio y las medidas de la tabla de referencia, rotuladas como promedio y no como la horma del taller

### Requirement: Opciones de la ficha con color e ícono
En la ficha de producto, cada opción de color SHALL mostrar un círculo con su color: los colores registrados en la opción o, si no hay, los deducidos de su nombre. Una combinación de colores SHALL mostrarse dividida. Cada característica (rango de talla, color, capellada y suela) SHALL tener un ícono en su título.

#### Scenario: Combinación sin colores registrados
- **GIVEN** un producto con la opción de color «Negro / Blanco» sin códigos registrados
- **WHEN** el comprador abre la ficha
- **THEN** la opción muestra un círculo mitad negro y mitad blanco junto a su nombre

#### Scenario: Color no reconocido
- **GIVEN** una opción de color con un nombre que no está en la paleta y sin códigos registrados
- **WHEN** el comprador abre la ficha
- **THEN** la opción muestra solo su nombre

### Requirement: Ubicación del taller en Google Maps
La página del taller SHALL mostrar «Ver en Google Maps» junto a la dirección cuando el taller registró un enlace válido de Google Maps y muestra su dirección. El enlace SHALL abrirse en otra pestaña.

#### Scenario: Taller con ubicación
- **GIVEN** un taller con enlace de Google Maps y dirección visible
- **WHEN** el comprador abre su página
- **THEN** ve «Ver en Google Maps» junto a la dirección y el enlace abre Google Maps en otra pestaña

#### Scenario: Dirección oculta
- **GIVEN** un taller que ocultó su dirección
- **WHEN** el comprador abre su página
- **THEN** no se muestra el enlace a Google Maps

### Requirement: Características del calzado en compra al detal
En la categoría, la búsqueda y la página del taller, el bloque «Características del calzado», con ícono en el título, SHALL ofrecer Talla, Color, Estilo, Capellada y Suela con los valores del calzado mostrado. Color SHALL mostrar cada color con su círculo y el nombre del taller; Estilo, píldoras con los estilos que tienen productos. El bloque MUST NOT ofrecer Horma ni facetas genéricas, y `horma=` en un enlace MUST NOT filtrar.

#### Scenario: Elegir un color
- **WHEN** el comprador pulsa Negro en una categoría
- **THEN** la lista se limita al calzado negro de esa categoría, el botón queda marcado y aparece «Limpiar filtros»
- **AND** al pulsarlo otra vez o limpiar, vuelve todo el calzado de la categoría

#### Scenario: Elegir un estilo
- **GIVEN** la categoría Hombre con estilos Zapatillas, Casual, Urbano, Botas y Sandalias
- **WHEN** el comprador pulsa Zapatillas
- **THEN** la lista muestra solo las zapatillas de la categoría, combinadas con las tallas y los demás filtros elegidos

#### Scenario: Valor que ya no existe
- **GIVEN** un enlace con un color, una talla o un estilo que ya no está disponible
- **WHEN** el comprador lo abre
- **THEN** el valor sigue visible y marcado en el bloque, para poder quitarlo, y la página no falla

#### Scenario: Celular
- **WHEN** el comprador abre el bloque en una pantalla de 390 px
- **THEN** los colores y los estilos pasan a varias filas sin desplazamiento horizontal

### Requirement: Tallas de selección múltiple
En «Características del calzado» y en los filtros de Mayorista B2B, la talla SHALL elegirse con bloques de números ordenados de menor a mayor, y SHALL poder marcarse más de uno. Cada bloque marcado SHALL distinguirse a simple vista y quedar anunciado como presionado.

#### Scenario: Marcar y desmarcar tallas
- **WHEN** el comprador marca 38 y 40 y luego desmarca 38
- **THEN** primero ve el calzado con talla 38 o 40 y después solo el de talla 40, sin perder los demás filtros

### Requirement: Íconos en filtros y navegación
Los títulos de Talla, Color, Capellada y Suela SHALL llevar su ícono. Catálogo, Hombre, Mujer, Niños, Infantil y Talleres SHALL llevar su ícono en la barra y en el menú del celular. Los íconos SHALL ser decorativos para el lector de pantalla.

#### Scenario: Navegación en el celular
- **WHEN** el comprador abre el menú en una pantalla de 390 px
- **THEN** cada categoría aparece con su ícono y su nombre, sin desplazamiento horizontal

### Requirement: Cédula o RUC del cliente
El cliente SHALL poder indicar su cédula (10 dígitos) o RUC (13 dígitos) al registrarse y en «Mi cuenta». El campo SHALL ser opcional. Si se indica, la tienda y el servidor SHALL validar la provincia, el tercer dígito y el dígito verificador, y el servidor SHALL guardarlo sin espacios, puntos ni guiones.

#### Scenario: Cédula válida con guiones
- **WHEN** el cliente guarda `17-1003406-5`
- **THEN** queda guardada como `1710034065`

#### Scenario: Dígito verificador incorrecto
- **WHEN** el cliente envía `1710034064` desde la tienda o directamente a la API
- **THEN** se rechaza con el motivo y no se guarda

### Requirement: Consulta por WhatsApp de una curva mayorista
En el catálogo Mayorista B2B, con una curva de pares armada, «Consultar por WhatsApp» SHALL abrir un mensaje con el producto, sus detalles, el enlace de su imagen, cada talla con sus pares en orden de talla, el total de pares y su precio, y el enlace a la ficha. Sin curva, el mensaje SHALL ser la consulta general del producto.

#### Scenario: Curva de tres tallas
- **GIVEN** una curva de 2 pares de las tallas 21, 22 y 24 de un producto a $33,00 el par
- **WHEN** el comprador pulsa «Consultar por WhatsApp»
- **THEN** el mensaje lista «Talla 21: 2 pares», «Talla 22: 2 pares» y «Talla 24: 2 pares» y termina con «Total: 6 pares · $198,00» y el enlace a la ficha

#### Scenario: Cambio de la curva
- **WHEN** el comprador resta un par antes de pulsar el botón
- **THEN** el mensaje refleja la nueva cantidad y el nuevo total

### Requirement: Pago con el enlace de una billetera digital
Al pagar a cada taller, la tienda SHALL mostrar el QR de cada billetera si existe y, si la billetera tiene enlace de pago, un botón «Pagar con …» que abra el enlace en otra pestaña, junto al dominio de destino. El pago con billetera SHALL seguir requiriendo el comprobante.

#### Scenario: Billetera con QR y enlace
- **GIVEN** un taller con DeUna (QR y enlace) y Peigo (solo QR)
- **WHEN** el comprador llega al pago de ese taller
- **THEN** ve los dos QR y un solo botón «Pagar con DeUna», con el dominio del enlace

### Requirement: Encabezado de categoría
Cada categoría SHALL abrir con su nombre como único `h1` y, en la misma línea, un zapato real por subcategoría con modelos. Cada zapato SHALL llevar a su subcategoría, con su nombre y su cantidad. Una oración SHALL decir los modelos, las tallas con existencias y el precio desde. Sin modelos, MUST NOT mostrar cifras vacías y SHALL llevar al catálogo completo.

#### Scenario: Categoría con modelos
- **GIVEN** la categoría Hombre con 9 modelos en tallas 21 a 43, el más barato a $23,60, y modelos en Zapatillas, Casual, Urbano, Botas y Sandalias
- **WHEN** el comprador abre Hombre
- **THEN** ve «9 modelos en tallas 21 a 43, desde $23,60» y un zapato de cada una de esas subcategorías, con su nombre y su cantidad

#### Scenario: Categoría sin modelos
- **GIVEN** la categoría Infantil sin modelos publicados
- **WHEN** el comprador la abre
- **THEN** el encabezado explica que aún no hay modelos y ofrece ver todo el calzado, sin cifras ni subcategorías

#### Scenario: Subcategoría
- **WHEN** el comprador abre Botas dentro de Hombre
- **THEN** el título es «Botas», la miga dice «Inicio / Hombre / Botas» y los demás estilos de Hombre siguen a la vista, con Botas marcada como la página actual

#### Scenario: Primera pantalla del celular
- **WHEN** el comprador abre Hombre en un celular de 390 × 844
- **THEN** ve el comienzo de los productos sin desplazarse

### Requirement: Encabezado de talleres
El listado de talleres SHALL abrir con un único `h1` y el plano de calles del centro de Cevallos, con las calles que tienen talleres resaltadas según la dirección que cada taller muestra. El encabezado SHALL decir cuántos talleres y modelos hay, cómo se compra y cómo vender en el marketplace. El plano SHALL tener un texto alternativo y atribuir sus datos a OpenStreetMap. Los textos SHALL estar en es, en y de.

#### Scenario: Listado de talleres
- **WHEN** el comprador abre Talleres
- **THEN** ve cuántos talleres y modelos publicados hay, cómo se compra, el plano con las calles que tienen talleres y el enlace «Vende con nosotros»

#### Scenario: Dirección oculta
- **GIVEN** un taller que ocultó su dirección en su página de la tienda
- **WHEN** el comprador abre Talleres
- **THEN** la calle de ese taller no se resalta por él

### Requirement: Carrusel de talleres en el inicio
El inicio SHALL mostrar los talleres activos en un anillo 3D que gira una tarjeta a la vez. Cada tarjeta SHALL mostrar el logo (o las iniciales), el nombre y la cantidad de productos, y la tarjeta del frente SHALL abrir su taller al pulsarla. El anillo SHALL girar con botones, con las flechas del teclado, arrastrando o pulsando una tarjeta lateral, en 450 ms como máximo, y MUST NOT avanzar solo.

#### Scenario: Recorrido continuo
- **GIVEN** cinco talleres activos con productos
- **WHEN** el comprador pulsa «Taller siguiente»
- **THEN** la siguiente tarjeta pasa al frente, muestra su cantidad de productos, por ejemplo «5 productos» para Nike, y la línea de estado anuncia la posición

#### Scenario: Pulsar una copia
- **WHEN** el comprador pulsa una tarjeta lateral
- **THEN** esa tarjeta gira al frente sin abrir el taller, y al pulsarla de nuevo se abre su página

#### Scenario: Sin botón de pausa
- **WHEN** el comprador abre el inicio
- **THEN** el carrusel no muestra un botón de pausa

### Requirement: Anillo de talleres con teclado y movimiento reducido
Solo la tarjeta del frente del anillo de talleres SHALL ser enfocable y leída por los lectores de pantalla, y con movimiento reducido el cambio SHALL ser inmediato.

#### Scenario: Pausa y teclado
- **WHEN** el comprador enfoca el anillo y usa las flechas
- **THEN** el anillo gira una tarjeta por pulsación, no avanza solo y el tabulador solo alcanza el enlace de la tarjeta del frente

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador gira el anillo
- **THEN** la tarjeta cambia de inmediato, sin giro animado ni desenfoque

### Requirement: Consulta por WhatsApp en la ficha del producto
La ficha del producto SHALL ofrecer «Consultar por WhatsApp» al taller dueño del producto, con el mismo contacto y las mismas reglas que las tarjetas del listado. Si el taller oculta su WhatsApp o no tiene un celular válido, MUST NOT mostrarse.

#### Scenario: Pedir información desde la ficha
- **GIVEN** un producto de Wonderland, que muestra su WhatsApp
- **WHEN** el comprador abre la ficha
- **THEN** ve «¿Dudas sobre este modelo? Pregunta a Wonderland» con el botón, que abre WhatsApp con el nombre y el enlace del producto

### Requirement: Cédula o RUC para cotizar al por mayor
En Mayorista B2B, la tienda SHALL mostrar el enlace al WhatsApp del taller para cotizar solo a clientes con sesión y una cédula o RUC válida en su cuenta. Sin sesión SHALL pedir el ingreso; sin identificación SHALL pedirla en la misma tarjeta, guardarla en la cuenta (validada por el servidor) y luego mostrar el enlace. El mensaje de cotización MUST NOT incluir precios.

#### Scenario: Cotizar sin cédula
- **GIVEN** un cliente con sesión y sin cédula ni RUC
- **WHEN** pulsa «Cotizar curva por WhatsApp»
- **THEN** la tarjeta le pide la cédula o el RUC y, al guardar una válida, muestra el enlace a WhatsApp con la curva sin precios

#### Scenario: Cotizar sin sesión
- **WHEN** alguien sin sesión pulsa el botón de cotizar
- **THEN** se le pide ingresar y no se muestra el número del taller

### Requirement: Un modelo por tarjeta en Mayorista B2B
El catálogo mayorista SHALL mostrar cada modelo en una sola tarjeta y en una sola página, con selectores de color, capellada y suela de las combinaciones existentes. Las tallas, el stock, la foto, la curva y la cotización SHALL corresponder a la combinación elegida. `calzarteCatalog` SHALL paginar por modelo y devolver todas sus variantes que cumplen los filtros. La tarjeta MUST NOT mostrar la ubicación de almacenamiento.

#### Scenario: Modelo con varias combinaciones
- **GIVEN** «Sandalia Confort» con cuatro combinaciones de color y capellada
- **WHEN** el comprador abre el catálogo mayorista
- **THEN** ve una sola tarjeta con los selectores de color y capellada, y al elegir otra combinación cambian la foto, el SKU y las tallas de la curva

#### Scenario: Modelo sin partir entre páginas
- **WHEN** el comprador recorre todas las páginas del catálogo mayorista
- **THEN** cada modelo aparece en una sola página con todas sus tallas

#### Scenario: Sin ubicación
- **WHEN** el comprador ve una tarjeta mayorista
- **THEN** no aparece «Ubicación de almacenamiento»

### Requirement: Aviso de sesión para cotizar
En Mayorista B2B, el aviso que pide iniciar sesión SHALL hablar de cotizar al por mayor y de la cédula o el RUC, no de comprar. La compra al detal SHALL conservar el aviso para comprar.

#### Scenario: Cotizar sin sesión
- **WHEN** un visitante sin sesión pulsa «Consultar por WhatsApp» en el catálogo mayorista
- **THEN** ve «Inicia sesión para cotizar» con las opciones de registrarse o iniciar sesión

### Requirement: Versión nueva de la tienda durante una compra
Si el comprador usa una página abierta antes de un despliegue y una acción de servidor ya no existe, la tienda SHALL avisarlo en un modal que pida recargar y repetir la acción, en lugar de mostrar el error técnico o una alerta del navegador. La página SHALL recargarse al pulsar «Recargar página». Si el error persiste tras la recarga, la tienda MUST NOT recargar en bucle.

#### Scenario: Guardar una dirección tras un despliegue
- **GIVEN** la página de direcciones abierta antes de un despliegue
- **WHEN** el comprador pulsa «Guardar dirección»
- **THEN** ve el modal de que la tienda se actualizó y, al pulsar «Recargar página», la página se recarga y puede guardar la dirección

#### Scenario: Error que persiste
- **GIVEN** que la página se recargó por una versión nueva hace menos de 30 segundos
- **WHEN** vuelve a fallar una acción de servidor
- **THEN** se muestra el error y no se recarga otra vez

### Requirement: Opciones sin existencias desactivadas en la ficha
En la ficha del producto, una opción SHALL mostrarse desactivada, con la etiqueta «Agotado», cuando ninguna variante con existencias la combine con lo ya elegido en las demás características. Lo elegido en su propia característica no SHALL contar. La ficha SHALL ofrecer limpiar la selección. Las existencias las SHALL validar el backend al añadir al carrito.

#### Scenario: Talla agotada en todos los colores
- **GIVEN** un zapato cuya talla 43 no tiene existencias en ninguna variante
- **WHEN** el comprador abre la ficha
- **THEN** la talla 43 aparece desactivada con la etiqueta «Agotado» y no se puede elegir

#### Scenario: Talla agotada en el color elegido
- **GIVEN** un zapato con existencias de la talla 40 en gris y sin existencias en café
- **WHEN** el comprador elige el color café
- **THEN** la talla 40 aparece desactivada, y las demás tallas con existencias en café siguen disponibles

#### Scenario: Limpiar la selección
- **GIVEN** un comprador que eligió talla y color, y otras opciones quedaron desactivadas por esa combinación
- **WHEN** pulsa «Limpiar selección»
- **THEN** se quitan las opciones elegidas y vuelven a habilitarse todas las opciones con existencias

### Requirement: Catálogo al detal con encabezado, taller y filtros
El catálogo al detal SHALL tener un encabezado destacado con los modelos, los talleres y accesos a las categorías. Cada tarjeta SHALL mostrar su taller. Los filtros SHALL permitir varias suelas a la vez y un taller, y en escritorio SHALL desplazarse por su cuenta. La ficha SHALL mostrar las tallas de menor a mayor, y Mayorista B2B SHALL ofrecer el filtro de color.

#### Scenario: Suelas y taller
- **WHEN** el comprador marca las suelas caucho y TR y elige el taller Wonderland
- **THEN** ve solo los modelos de Wonderland con una de esas suelas, y cada tarjeta indica «Wonderland»

#### Scenario: Tallas en la ficha
- **GIVEN** un modelo con tallas 43, 42, 41, 40 y 39 creadas en ese orden
- **WHEN** el comprador abre su ficha
- **THEN** ve las tallas 39, 40, 41, 42 y 43

### Requirement: Plazo de pago visible y medios de pago separados
En «Revisar y confirmar pedido», el checkout SHALL avisar que hay como máximo 45 minutos para pagar, subir el comprobante y acordar la entrega con el almacenista. Mientras haya una reserva pendiente, un contador flotante SHALL mostrar el tiempo restante según el vencimiento del servidor. Los medios de pago de cada taller SHALL mostrarse en bloques separados, y los botones de PayPal no SHALL superponerse al encabezado.

#### Scenario: Llegar a la revisión
- **WHEN** el comprador llega a «Revisar y confirmar pedido»
- **THEN** ve el aviso del plazo de 45 minutos y lo que debe completar en ese tiempo

#### Scenario: Reservar
- **WHEN** el comprador confirma y se reservan sus pares
- **THEN** aparece un contador flotante con el tiempo restante, que sigue a la vista al desplazarse

#### Scenario: Taller con PayPal y transferencia
- **GIVEN** un taller que ofrece PayPal y transferencia, pero no billetera
- **WHEN** el comprador ve cómo pagarle
- **THEN** ve dos bloques numerados separados por «o», y los botones de PayPal quedan bajo el encabezado al desplazarse

### Requirement: Barra de menús con la sección activa
La barra de menús SHALL marcar la sección actual, también en sus subpáginas. Su resaltado al pasar el mouse SHALL dejar el texto legible. Los botones del encabezado (favoritos, carrito, cuenta, idioma, tema y sonido) SHALL tener un resaltado propio, distinto del de los menús. El logo SHALL ocupar poco alto, para que la fila del buscador no sea más alta que el buscador y sus botones.

#### Scenario: Sección activa
- **WHEN** el comprador abre la colección Hombre
- **THEN** «Hombre» aparece marcado como la sección actual

#### Scenario: Botones del encabezado
- **WHEN** el comprador pasa el mouse por el carrito y después por «Mujer»
- **THEN** el carrito se resalta con una pastilla ámbar y «Mujer» con el fondo tenue del menú

#### Scenario: Barra de menús al desplazarse
- **WHEN** el comprador baja por la página
- **THEN** la barra de menús se esconde detrás de la fila del buscador, sin mover el contenido
- **WHEN** vuelve a subir, o llega a la barra con el teclado
- **THEN** la barra reaparece

### Requirement: Favoritos, carrito y pedidos según la sesión
Los favoritos, el carrito lateral y «Mis pedidos» SHALL estar disponibles solo con sesión. Sin sesión, el corazón, los favoritos y el carrito SHALL mostrar un aviso para iniciar sesión, y «Mis pedidos» no SHALL mostrarse. Los favoritos y el carrito lateral SHALL mostrar la foto de cada modelo. Al agregar un producto, el contador del carrito SHALL actualizarse sin esperar la consulta periódica.

#### Scenario: Favoritos sin sesión
- **GIVEN** un visitante sin sesión
- **WHEN** pulsa el corazón de un producto o el ícono de favoritos
- **THEN** ve el aviso para iniciar sesión y no se guarda nada

#### Scenario: Carrito con fotos
- **GIVEN** un cliente con sesión que agregó un par desde la ficha
- **WHEN** abre el carrito lateral
- **THEN** el contador ya muestra el par y el carrito incluye la foto del producto

### Requirement: Medios de pago del taller en el checkout
El checkout SHALL ofrecer la transferencia bancaria, la billetera digital y el PayPal del taller en un bloque por taller, con los medios de ese taller, y el comprador SHALL elegir uno por bloque (si hay uno solo, queda elegido). El paso «Pago» SHALL mostrar a cada taller su medio. No SHALL listar métodos de Vendure como «Standard Payment». Los textos SHALL hablar de pagar «a cada taller» solo con talleres distintos en el carrito.

#### Scenario: Un solo taller
- **GIVEN** un carrito con productos de un solo taller que acepta solo transferencia
- **WHEN** el comprador llega a «Medio de pago»
- **THEN** ve el bloque del taller con «Transferencia bancaria» ya elegida, sin «Standard Payment» ni el texto «Pagar a cada taller»

#### Scenario: Talleres con medios distintos
- **GIVEN** Wonderland acepta transferencia y PayPal, y Rossy solo billetera
- **WHEN** el comprador elige PayPal para Wonderland
- **THEN** puede continuar con PayPal para Wonderland y billetera para Rossy, y el paso «Pago» muestra cada uno en su taller

### Requirement: Revisión del envío y paso Pago
La revisión SHALL detallar el transportista, el servicio, el plazo y el precio elegidos para cada taller. Tras reservar, un paso «Pago» SHALL mostrar los datos del medio elegido de cada taller y un botón de WhatsApp para coordinar el pago y la entrega con ese taller.

#### Scenario: Revisar el envío
- **GIVEN** un comprador que eligió Servientrega para su taller en el paso 2
- **WHEN** llega a la revisión
- **THEN** la tarjeta de envío muestra el taller, «Servientrega», el servicio, el plazo, el precio y el destino

#### Scenario: Pagar después de reservar
- **WHEN** el comprador pulsa «Reservar y pagar a Taller Artesanal El Colibrí»
- **THEN** el checkout pasa al paso «Pago» con los datos de la transferencia, el comprobante y el botón «Coordinar por WhatsApp», que abre WhatsApp con el código del pedido y el importe

### Requirement: Contador de la reserva en toda la tienda
Mientras haya una reserva pendiente, el contador del plazo de pago SHALL verse en toda la tienda y SHALL enlazar al paso «Pago». SHALL poder minimizarse a un círculo cuyo borde marca el tiempo restante.

#### Scenario: Navegar durante la reserva
- **GIVEN** una reserva pendiente
- **WHEN** el comprador minimiza el contador y abre la página de un taller
- **THEN** ve un círculo con el tiempo restante y su borde se vacía; al abrirlo, «Ir a pagar» lo lleva al paso «Pago» del checkout

### Requirement: Dirección de envío en Ecuador
La tienda SHALL vender solo en Ecuador: Vendure SHALL tener a Ecuador como único país habilitado y a sus 24 provincias como regiones `Province` hijas del país. En la dirección de envío, el comprador SHALL elegir la provincia y una ciudad (cantón) de esa provincia, y el país SHALL mostrarse fijo en Ecuador, sin poder enfocarse ni seleccionarse. El modal de dirección SHALL tener una cabecera fija y un pie fijo.

#### Scenario: Elegir provincia y ciudad
- **WHEN** el comprador elige la provincia Tungurahua
- **THEN** la lista de ciudades muestra solo sus 9 cantones, entre ellos Cevallos, y el país dice «Ecuador» sin poder cambiarse ni enfocarse

#### Scenario: Cambiar de provincia
- **GIVEN** un comprador que eligió Tungurahua y Ambato
- **WHEN** cambia la provincia a Pichincha
- **THEN** la ciudad se vacía y la lista ofrece los cantones de Pichincha

#### Scenario: Guardar la dirección
- **WHEN** el comprador completa la dirección y pulsa «Guardar dirección» en el pie del modal
- **THEN** la dirección se guarda con la ciudad, la provincia y el país EC, y queda seleccionada para el envío

### Requirement: Ficha bajo el encabezado y ayuda de tallas del modelo
En escritorio, la galería de la ficha SHALL fijarse justo bajo el encabezado visible y SHALL subir con él cuando la barra de menús se esconde. El modal «Mide tu pie» SHALL tener una cabecera fija (ícono, título y cerrar) y un pie fijo (consejo, cerrar y elegir número), con el contenido desplazable entre ellos. En la ficha, su tabla SHALL indicar en cada número si el modelo lo tiene disponible, agotado o no se fabrica.

#### Scenario: Bajar por la ficha
- **WHEN** el comprador baja por la ficha y la barra de menús se esconde
- **THEN** la galería queda pegada bajo la fila del buscador, sin hueco encima

#### Scenario: Tallas del modelo en el modal
- **GIVEN** un modelo que se fabrica del 38 al 42, con el 40 agotado en el color elegido
- **WHEN** el comprador abre «Mide tu pie»
- **THEN** el 38, 39, 41 y 42 aparecen como disponibles, el 40 como agotado y los demás números como «No se fabrica»; el título y el botón de cerrar siguen visibles al desplazarse

### Requirement: Contacto del taller en texto
La cabecera de la página de un taller SHALL mostrar en texto el teléfono y el correo publicados, además de los botones de contacto.

#### Scenario: Taller con teléfono y correo
- **GIVEN** un taller que no ocultó su teléfono ni su correo
- **WHEN** el comprador abre su página
- **THEN** ve el número y el correo escritos, que abren la llamada y el correo, y debajo los botones de contacto

### Requirement: Seguir comprando mientras el taller revisa el pago
Cuando cada parte vigente de un pedido reservado está pagada o tiene su comprobante enviado o aprobado, el pedido SHALL dejar de ser el carrito y SHALL quedar en «Mis pedidos», donde su dueño SHALL poder pagar o reenviar un comprobante rechazado. Con todo enviado, «Mis pedidos» SHALL mostrar solo el estado del pago de cada taller, sin medios de pago. Mientras falte pagar alguna parte, la tienda SHALL pedir terminar el pago, en lugar del error de Vendure.

#### Scenario: Comprobante enviado
- **GIVEN** un pedido reservado de Wonderland, sin pagar
- **WHEN** el comprador envía el comprobante de la transferencia
- **THEN** la tienda lo lleva a su pedido en «Mis pedidos» con «Tu pago está en revisión» y «Seguir comprando», sin «Completa tu pago»
- **AND** al agregar otro zapato, se abre un carrito nuevo

#### Scenario: Falta pagar un taller
- **GIVEN** un pedido con Wonderland y Calzado GUSMAR, con el comprobante de Wonderland enviado
- **WHEN** el comprador intenta agregar otro producto
- **THEN** la tienda le pide terminar el pago en «Finalizar compra» y el pedido no cambia

#### Scenario: Comprobante rechazado
- **GIVEN** un pedido liberado del carrito cuyo comprobante el taller rechazó, con la reserva vigente
- **WHEN** el comprador abre el pedido en «Mis pedidos»
- **THEN** ve el comprobante rechazado y puede enviar otro

#### Scenario: Pago aprobado
- **WHEN** cada taller aprobó el comprobante y el comprador abre el pedido
- **THEN** ve «Pago confirmado», sin «La reserva no está vigente» ni «Recibimos tu pago»

#### Scenario: Pedido ajeno
- **WHEN** alguien pide las instrucciones de pago o envía un comprobante con el código de un pedido de otro cliente
- **THEN** la operación se rechaza con el mismo error que para un código inexistente

### Requirement: Dirección de envío por calles
El formulario de dirección del checkout SHALL pedir la calle principal (obligatoria), el número y la calle secundaria en campos separados, y SHALL guardarlos en una sola línea con el formato «principal número y secundaria». Al volver a mostrar una dirección guardada con ese formato, SHALL separarla en los mismos campos.

#### Scenario: Dirección con intersección
- **WHEN** el comprador escribe «Av. Amazonas», «N34-12» y «Av. República»
- **THEN** la dirección se guarda como «Av. Amazonas N34-12 y Av. República»

#### Scenario: Sin calle principal
- **WHEN** el comprador guarda la dirección sin calle principal
- **THEN** el campo muestra «La calle es obligatoria» y la dirección no se guarda

### Requirement: Comprobante con campos obligatorios y datos de la cuenta para copiar
En el paso «Pago», el comprobante SHALL mostrar el archivo, la referencia y la entidad emisora como obligatorios, y cada error SHALL aparecer junto a su campo. La cuenta bancaria del taller SHALL ofrecer «Copiar todo» con sus datos, el importe y el código del pedido. El aviso de comprobantes enviados a todos los talleres SHALL aparecer solo con varios talleres. Al abrir el paso «Pago», la revisión SHALL quedar marcada como completada.

#### Scenario: Comprobante sin referencia
- **GIVEN** un comprobante adjunto sin número de referencia
- **WHEN** el comprador pulsa «Enviar comprobante»
- **THEN** el campo de referencia muestra su error, recibe el foco y no se envía nada

#### Scenario: Copiar la cuenta
- **WHEN** el comprador pulsa «Copiar todo» en la transferencia de Wonderland
- **THEN** copia banco, tipo y número de cuenta, titular, importe y código del pedido en líneas separadas

### Requirement: Favoritos con datos actuales
El panel de favoritos SHALL mostrar, consultados al abrirlo, la foto, el precio, el taller, si hay existencias y las tallas disponibles de cada calzado. Si la consulta falla, SHALL mostrar el nombre y la foto guardados.

#### Scenario: Favorito antiguo sin foto
- **WHEN** el comprador abre el panel con un favorito guardado sin foto
- **THEN** ve la foto actual del calzado, su precio, el taller y las tallas con stock

### Requirement: Detalle del pedido legible
El detalle de un pedido SHALL mostrar los productos sin desbordarse, agrupados por taller bajo un encabezado con su nombre. SHALL tener tarjetas con íconos para la dirección de envío, la de facturación y el envío, y el pago con su método y estado en el idioma de la tienda. El envío comunitario SHALL mostrarse como una sola fila con su costo total y su transportista, sin el reparto entre talleres; cada envío por separado, con su taller, su transportista y su costo.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido reservado de dos talleres que envían por separado
- **THEN** ve los productos de cada taller bajo su nombre, y el transportista y el costo del envío de cada taller

#### Scenario: Envío mixto
- **GIVEN** un pedido de Wonderland y GUSMAR en envío comunitario por $6,90 y Rossy por separado por $4,00
- **WHEN** el comprador abre el pedido
- **THEN** «Método de envío» muestra «Envío comunitario» por $6,90 con el taller de turno, y Rossy por $4,00

### Requirement: Avance del pedido en vivo
El detalle de un pedido SHALL mostrar en su cabecera el avance del taller: Pendiente de pago, Pago en revisión, Pago aprobado, Alistamiento, Despachado, Entregado o Cancelado; con varios talleres, el de cada uno y en general el del más atrasado. SHALL actualizarse sin recargar, y los avisos de pago SHALL hablar de «el taller» si es uno solo. Un comprobante rechazado SHALL avisarse en un modal con el motivo y las opciones del comprador.

#### Scenario: El taller empieza a alistar
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el pago aprobado
- **WHEN** el taller escanea el primer par en Alistamiento
- **THEN** en pocos segundos el distintivo pasa a «Alistamiento» con los pares alistados, sin recargar

#### Scenario: Un solo taller
- **WHEN** el taller de un pedido de un solo taller aprueba el pago
- **THEN** el aviso dice «El taller confirmó tu pago», no «Cada taller»

#### Scenario: Comprobante rechazado con el pedido abierto
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el comprobante en revisión
- **WHEN** el taller lo rechaza con el motivo «El monto no coincide»
- **THEN** en pocos segundos se abre un modal con ese motivo, «Volver a comprar» y los contactos que el taller publica; no se repite en la siguiente visita, pero la fila de ese taller conserva un ícono de alerta que lo abre

#### Scenario: Volver a comprar
- **WHEN** el comprador pulsa «Volver a comprar» en el modal
- **THEN** los mismos pares de ese taller se agregan al carrito con las reglas de stock de la tienda y se abre el carrito

### Requirement: SEO social y rastreo del storefront
El storefront SHALL exponer `/robots.txt`, `/sitemap.xml` y tarjetas OpenGraph dinamicas para la portada, fichas de producto y perfiles de taller en sus idiomas soportados, excluyendo las rutas privadas de compra y cuenta del rastreo automatizado.

#### Scenario: Consulta de robots y sitemap
- **WHEN** un rastreador o cliente HTTP solicita `/robots.txt` o `/sitemap.xml`
- **THEN** recibe respuestas validas con reglas que restringen `/api/`, carrito, checkout, cuenta e inicio de sesion, e incluyen las URLs publicas del catalogo y talleres

#### Scenario: Generacion de imagen social dinamica
- **WHEN** se solicita la ruta `opengraph-image` de la portada, de un modelo publicado o de un taller activo
- **THEN** el storefront genera una imagen PNG dinamica con la identidad de CalzArte y el titulo correspondiente, o un respaldo valido cuando la entidad no este disponible

### Requirement: Pagina 404 localizada
El storefront SHALL devolver estado HTTP 404 para rutas inexistentes dentro de `/<locale>/...` con un mensaje claro en el idioma activo y enlaces de recuperacion hacia el catalogo y talleres.

#### Scenario: Navegacion a una ruta inexistente
- **WHEN** un visitante accede a una URL desconocida bajo `/es/`, `/en/` o `/de/`
- **THEN** recibe HTTP 404 sin errores de aplicacion y ve enlaces accesibles para volver al inicio, explorar calzado o visitar los talleres

### Requirement: Modal del comprobante rechazado con cabecera y pie
El modal «Tu comprobante fue rechazado» SHALL tener una cabecera fija (icono, título, descripción y cerrar), un cuerpo desplazable con cada pedido rechazado y un pie fijo con «Cerrar», como los demás modales de la tienda. Los contactos del taller SHALL ser íconos en círculos de 44 px, con su nombre al pasar el cursor y para lectores de pantalla.

#### Scenario: Varios pedidos rechazados
- **GIVEN** un comprador con dos pedidos de taller rechazados
- **WHEN** abre el aviso en la pantalla de un celular
- **THEN** la cabecera y el pie siguen visibles mientras desplaza los dos pedidos

### Requirement: Preguntar por otros números desde «Mide tu pie»
En la tabla de «Mide tu pie», los números que el producto no tiene SHALL decir «Sin stock». Si el número recomendado no está en el producto o está agotado en la combinación elegida, y el taller publica su WhatsApp, el modal SHALL ofrecer un botón para preguntarle por WhatsApp, con el producto y el número en el mensaje.

#### Scenario: Número fuera del rango
- **GIVEN** un producto del 23 al 34 de un taller con WhatsApp
- **WHEN** el comprador mide un pie del número 38
- **THEN** ve el aviso de que su número no está y el botón «Preguntar por WhatsApp», que abre el chat del taller con el mensaje sobre el número 38

### Requirement: Quitar la opción elegida en la ficha
En la ficha, un segundo clic sobre la opción elegida (o Espacio o Intro con el foco en ella) SHALL quitarla, y las opciones de las otras características que había desactivado SHALL volver a poder elegirse. «Limpiar selección» SHALL mostrarse con un icono.

#### Scenario: Liberar las tallas
- **GIVEN** el color negro elegido y la talla 39 desactivada porque no hay negro en 39
- **WHEN** el comprador vuelve a hacer clic en negro
- **THEN** negro deja de estar elegido y la talla 39 se puede elegir

### Requirement: Pedidos rápidos al taller por WhatsApp en el pago
En el paso de pago, la viñeta «WhatsApp y preguntas» de cada taller, cerrada al inicio, SHALL desplegar «Coordinar por WhatsApp», «Solicitar más tiempo», «Solicitar una rebaja» y «Pedir ayuda». Cada uno SHALL abrir el chat del taller con un mensaje ya escrito que incluye el pedido y el importe y, para pedir más tiempo, el plazo de pago si lo hay. Solo una viñeta del taller SHALL quedar abierta a la vez.

#### Scenario: Pedir más tiempo
- **GIVEN** un pedido por pagar con plazo hasta las 18:30
- **WHEN** el comprador abre «WhatsApp y preguntas» y pulsa «Solicitar más tiempo»
- **THEN** se abre WhatsApp con el taller y un mensaje con el código del pedido, el importe y el plazo

#### Scenario: Una viñeta abierta
- **GIVEN** la viñeta «Cupón» abierta
- **WHEN** el comprador pulsa «WhatsApp y preguntas»
- **THEN** se cierra el cupón y se despliega el bloque de WhatsApp

### Requirement: Cabecera del pedido con datos clave
La cabecera de un pedido SHALL destacar el número de orden, con el código en segundo plano, la fecha, la hora y el avance general. SHALL tener una fila por taller con su logo, su código de pedido, su plazo de pago si corre y su estado. SHALL incluir el total, los pares, los talleres como badges que abren su página y el costo del envío; si una promoción lo descuenta, SHALL mostrarlo tachado y aclarar que es gratis por promoción.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido con pares de dos talleres
- **THEN** la cabecera muestra «Orden #» con su número, el código, la fecha y la hora, el estado general, una fila por taller con su logo, su código y su avance, el total, los pares, los dos talleres como enlaces y el envío

#### Scenario: Envío gratis por promoción
- **GIVEN** un pedido con $12,35 de envío y la promoción «Envío Gratis en Calzado sobre $50»
- **WHEN** el comprador abre el pedido
- **THEN** el bloque «Envío» muestra $12,35 tachado y «Gratis por promoción», y el resumen muestra el envío de $12,35 y el descuento de la promoción

#### Scenario: Reserva cancelada y reserva vencida
- **GIVEN** un pedido con un taller que canceló y otro cuya reserva venció
- **WHEN** el comprador pasa el cursor por el estado de cada uno, o lo enfoca
- **THEN** lee «Reserva cancelada» en el primero y «Reserva vencida y liberada» en el segundo; en una pantalla táctil lo ve bajo el código

#### Scenario: Comprobante rechazado de un taller
- **GIVEN** un pedido de tres talleres en el que uno rechazó el comprobante
- **WHEN** el comprador abre el pedido
- **THEN** solo la fila de ese taller tiene el ícono de alerta, que abre el modal con su motivo

### Requirement: Contadores de pago por taller
Cada contador del plazo de pago SHALL decir de qué taller es: en el pago, con su nombre junto al código de su pedido; en el detalle del pedido, dentro de la fila del taller. El contador flotante SHALL mostrar un temporizador por plazo, con los talleres que vencen a la vez. Si un taller dio más tiempo, su temporizador SHALL ir aparte. Con el pago confirmado, el contador de ese taller SHALL desaparecer.

#### Scenario: Un taller dio más tiempo
- **GIVEN** un carrito de Wonderland y Calzado Rossy, y Wonderland extendió su plazo una hora
- **WHEN** el comprador mira el contador flotante
- **THEN** ve dos temporizadores: el de Calzado Rossy y el de Wonderland, con una hora más

#### Scenario: Pedido pagado y despachado
- **GIVEN** Wonderland con el pago confirmado y el pedido despachado, Rossy con el pago confirmado sin despachar y Andino con el pago pendiente
- **WHEN** el comprador abre el pedido
- **THEN** solo la fila de Andino tiene contador

### Requirement: Resumen del pedido por taller
El resumen del checkout SHALL agrupar los pares por taller, con una línea separadora y el nombre del taller en el medio, que SHALL enlazar a la página del taller. Bajo el nombre de cada taller del envío comunitario SHALL ir el badge «Envío comunitario», con un icono de información que explica cómo funciona al pasar el cursor, al enfocarlo o al tocarlo. Cada producto SHALL mostrar su color, talla, capellada y suela con su etiqueta, y la cantidad con el precio unitario.

#### Scenario: Dos talleres
- **WHEN** el carrito tiene pares de Wonderland y Rossy
- **THEN** el resumen muestra los de Wonderland bajo su nombre y los de Rossy bajo el suyo, y cada nombre abre la página del taller

#### Scenario: Taller del envío comunitario
- **GIVEN** Wonderland y GUSMAR con envío comunitario y Rossy sin él
- **WHEN** el comprador pasa el cursor por el icono de información bajo Wonderland
- **THEN** ve que su envío va en un solo paquete con el de GUSMAR, que lo despacha el taller de turno y que el costo se reparte en partes iguales; Rossy no lleva el badge

#### Scenario: Características del par
- **GIVEN** un par «San Valentín» negro, blanco y café, talla 29, capellada de cuero y suela de caucho
- **WHEN** el comprador mira el resumen
- **THEN** ve «San Valentín» y debajo Color, Talla, Capellada y Suela con sus valores, en lugar del nombre de la variante en una línea

### Requirement: Aviso y costo del envío por partes
En el paso de envío, el checkout SHALL avisar qué talleres no tienen el envío comunitario activado y que su envío va por separado. Con más de una parte, SHALL mostrar el costo de cada envío (el comunitario y el de cada taller separado) con su transportista, y el total.

#### Scenario: Un taller sin envío comunitario
- **GIVEN** Rossy sin envío comunitario en un carrito de tres talleres
- **WHEN** el comprador llega al paso de envío
- **THEN** ve «Rossy no tiene activado el envío comunitario: su envío va por separado» y, al elegir, el costo de cada parte y el total

### Requirement: Campo de cupón por taller en el pago
El bloque de cada taller del paso «Pago» SHALL ofrecer la viñeta «Cupón», cerrada al inicio, junto al importe que se paga a ese taller, mientras esa parte se puede pagar. Al pulsarla SHALL desplegar el campo «¿Tienes un cupón de {taller}?». Con el cupón aplicado, la viñeta SHALL mostrar el código, y el bloque el descuento y la opción de quitarlo. Si el cupón no vale, SHALL mostrar el motivo junto al campo.

#### Scenario: Cupón de otro taller
- **WHEN** el comprador escribe en el bloque de Rossy un cupón de Wonderland
- **THEN** ve que el cupón no es de Rossy o no existe, y el importe no cambia

#### Scenario: Campo visible
- **WHEN** el comprador abre el bloque de Rossy
- **THEN** ve la viñeta «Cupón» cerrada y, al pulsarla, el campo del cupón

### Requirement: Volver a enviar el comprobante tras un rechazo
Si un taller rechaza el comprobante y retiene la reserva, el paso «Pago» y «Mis pedidos» SHALL abrir un modal con el motivo del taller, una vez por rechazo, y SHALL llevar al bloque de ese taller para volver a ingresar los datos de pago. El bloque SHALL mostrar el motivo. Mientras un comprobante está en revisión, el pago SHALL actualizarse sin recargar. Al enviar el comprobante nuevo, SHALL aparecer un aviso arriba a la derecha que diga que el pago se está revisando de nuevo.

#### Scenario: El taller rechaza mientras el comprador espera
- **GIVEN** un comprador en el paso «Pago» con el comprobante de Wonderland en revisión
- **WHEN** Wonderland lo rechaza y retiene la reserva con el motivo «La referencia no se lee»
- **THEN** en pocos segundos se abre el modal con ese motivo y, al pulsar «Volver a ingresar mis datos de pago para Wonderland», queda a la vista el bloque de Wonderland

#### Scenario: Comprobante reenviado
- **WHEN** el comprador envía el nuevo comprobante de Wonderland
- **THEN** ve arriba a la derecha «Tu pago se está revisando de nuevo» y el badge de Wonderland pasa a «En revisión»

### Requirement: Miniaturas sin imágenes rotas
Si la foto de un producto no carga, las tarjetas, la ficha, el checkout, el carrito, la confirmación y «Mis pedidos» SHALL mostrar un icono de calzado con el nombre del producto como texto accesible, en lugar de una imagen rota. La rueda del inicio y la vitrina de cada taller SHALL omitir ese modelo.

#### Scenario: Foto ausente en el CDN
- **GIVEN** un producto cuya foto responde 404 en el CDN
- **WHEN** el comprador abre el resumen del checkout
- **THEN** ve el icono de calzado en el lugar de la foto, con el mismo tamaño

#### Scenario: Foto ausente en el listado
- **GIVEN** un producto cuya foto responde 404
- **WHEN** el comprador abre su categoría
- **THEN** la tarjeta muestra el icono de calzado y sigue llevando a la ficha

#### Scenario: Foto ausente en la rueda del inicio
- **GIVEN** un producto cuya foto responde 404
- **WHEN** el comprador abre el inicio
- **THEN** la rueda muestra los demás modelos y ningún espacio vacío

### Requirement: Iconos en la sesión de la cabecera
La cabecera de la tienda SHALL mostrar «Ingresar» con un icono de inicio de sesión. El menú de la cuenta SHALL mostrar cada opción con su icono: perfil, pedidos y cerrar sesión.

#### Scenario: Comprador con sesión
- **WHEN** un comprador con sesión abre el menú de su cuenta
- **THEN** ve «Perfil», «Mis pedidos» y «Cerrar sesión», cada uno con su icono

### Requirement: Pago por taller en acordeones
Con dos o más talleres, el paso «Pago» SHALL mostrar cada taller en un acordeón con su nombre, su importe y un badge de estado que explica el estado al pasar el cursor. SHALL abrirse primero el del primer taller con algo por hacer y, al pagar a un taller o enviar su comprobante, el del siguiente taller pendiente. Cerrar un acordeón no SHALL borrar un comprobante a medias.

#### Scenario: Pago en orden
- **GIVEN** Wonderland, Rossy y GUSMAR por pagar
- **WHEN** el comprador envía el comprobante de Wonderland
- **THEN** el badge de Wonderland pasa a «En revisión» y se abre el acordeón de Rossy

#### Scenario: Un comprobante rechazado
- **GIVEN** Wonderland pagado y el comprobante de Rossy rechazado
- **WHEN** el comprador llega al paso «Pago»
- **THEN** se abre el acordeón de Rossy con el badge «Rechazado», y el de Wonderland dice «Pagado»

### Requirement: Revisión con el medio de cada taller
Con varios talleres, el bloque «Método de pago» de la revisión SHALL mostrar una fila por taller con su nombre y el medio elegido, con su icono. «Editar» en cualquier bloque de la revisión SHALL abrir ese paso y desplazar la página hasta él.

#### Scenario: Cambiar la dirección
- **WHEN** el comprador pulsa «Editar» en la dirección de envío
- **THEN** se abre el paso de la dirección y la página sube hasta él

### Requirement: Ingresar después de restablecer la contraseña
Al restablecer la contraseña, la tienda SHALL cerrar la sesión que abre el cambio y SHALL llevar a «Ingresar», con un aviso de que la contraseña se cambió.

#### Scenario: Contraseña nueva
- **WHEN** el cliente restablece su contraseña desde el enlace del correo
- **THEN** llega a «Ingresar» sin sesión y ve «Tu contraseña se cambió. Ingresa con tu correo y la contraseña nueva»

### Requirement: Errores de la cuenta en el idioma de la tienda
Los errores al cambiar la contraseña o el correo y al restablecer la contraseña SHALL mostrarse en el idioma de la tienda según su código.

#### Scenario: Contraseña actual incorrecta
- **WHEN** el cliente escribe mal su contraseña actual en «Cambiar contraseña»
- **THEN** ve «La contraseña actual no es correcta» y no el mensaje de Vendure en inglés

### Requirement: Datos personales bloqueados durante una compra
Con un carrito reservado o un pedido de un taller sin despachar, el servidor SHALL rechazar cambios del nombre, el celular, la cédula o RUC y el correo del cliente. En una compra de varios talleres con alguno cancelado, los que ya cobraron no SHALL bloquear los datos; los que esperan o revisan el pago, sí. La página SHALL explicarlo con un enlace al pedido. La contraseña SHALL poder cambiarse.

#### Scenario: Pago en revisión
- **GIVEN** un cliente con el comprobante de un taller en revisión
- **WHEN** intenta cambiar su celular
- **THEN** el servidor lo rechaza y «Mi perfil» muestra el aviso con el pedido

#### Scenario: Un taller cobró y los demás se cancelaron
- **GIVEN** una compra de tres talleres, uno con el pago confirmado y dos cancelados
- **WHEN** el cliente abre «Mi perfil»
- **THEN** no ve el aviso de la compra en proceso y puede cambiar sus datos

### Requirement: Filtros de búsqueda bajo el encabezado visible
La barra de filtros de /search SHALL quedar fija justo bajo el encabezado visible y SHALL subir con él cuando la barra de menús se esconde.

#### Scenario: Desplazarse hacia abajo
- **WHEN** el cliente baja por los resultados y la barra de menús se esconde
- **THEN** los filtros suben con el encabezado sin dejar un hueco

### Requirement: Disponibilidad al momento en la ficha
La ficha del producto SHALL mostrar la disponibilidad de cada variante consultada al abrirla, aunque el resto del producto venga de la caché, incluido el número de pares que se pueden comprar. El contador de cantidad SHALL limitarse a esos pares menos los que el comprador ya tiene en su carrito. Si el carrito ya tiene todos, «Agregar al carrito» SHALL quedar bloqueado con una explicación.

#### Scenario: Último par reservado por otro comprador
- **GIVEN** una variante con su último par reservado por otro pedido
- **WHEN** el cliente abre la ficha
- **THEN** esa talla y color aparecen agotados y no se pueden agregar

#### Scenario: Un solo par disponible
- **GIVEN** una combinación con un solo par del número 32
- **WHEN** el cliente la elige
- **THEN** la ficha dice «Queda 1 par» y el contador no pasa de 1

#### Scenario: El par ya está en el carrito
- **GIVEN** el único par de una combinación ya está en el carrito del cliente
- **WHEN** el cliente vuelve a elegir esa combinación
- **THEN** «Agregar al carrito» queda bloqueado y la ficha explica que el carrito ya tiene el único par

### Requirement: Pares que se acabaron al agregar
Si al agregar al carrito quedaban menos pares de los pedidos, la tienda SHALL decir cuántos se agregaron. Si no quedaba ninguno, SHALL explicarlo en su idioma. En ambos casos SHALL recargar la disponibilidad.

#### Scenario: Quedaban menos pares de los pedidos
- **GIVEN** el cliente pide 3 pares y, mientras tanto, otro comprador reservó 2 de los 3 que había
- **WHEN** pulsa «Agregar al carrito»
- **THEN** el aviso dice «Solo quedaba 1 par» y que lo agregó al carrito

### Requirement: Pedido de varios talleres según sus pagos
En una compra de varios talleres, solo SHALL despachar los talleres que confirmaron el pago. Si se cancelan los pedidos de todos, el pedido principal SHALL pasar a «Cancelado» con una nota pública. «Mis pedidos» SHALL mostrar el estado según los talleres y cuántos se cancelaron.

#### Scenario: Ningún taller confirmó el pago
- **GIVEN** un pedido de dos talleres con ambos comprobantes rechazados y la reserva liberada
- **WHEN** se cierra la compra
- **THEN** el pedido queda «Cancelado» y «Mis pedidos» indica que no tiene validez

#### Scenario: Un taller cancelado
- **GIVEN** un pedido de dos talleres, uno despachado y otro con el pago rechazado
- **WHEN** el cliente abre «Mis pedidos»
- **THEN** ve el estado «Enviado» y «1 de 2 talleres cancelados»

### Requirement: Estado de los pedidos en una consulta
«Mis pedidos» SHALL obtener el estado según los talleres de todos los pedidos de la página con una sola consulta a la base de datos.

#### Scenario: Página de 10 pedidos
- **WHEN** el cliente abre «Mis pedidos» con 10 pedidos
- **THEN** los estados de los talleres se leen en una sola consulta

### Requirement: Aviso de despacho al comprador
Cuando el pedido de un taller pase a despachado, la tienda SHALL abrir un modal que lo avise al comprador. SHALL mostrarse en el detalle del pedido y en «Mis pedidos», sin recargar la página, una sola vez por pedido de taller en ese navegador.

#### Scenario: Despacho con la página abierta
- **GIVEN** un comprador con el detalle de su pedido abierto
- **WHEN** el taller confirma el despacho
- **THEN** en menos de un minuto se abre un modal con el taller y el estado «Despachado»

### Requirement: Bloque de tiempo pagado
Cuando el pago del pedido de un taller quede confirmado, la tienda SHALL avisarlo con un mensaje arriba a la derecha, una vez por pedido de taller. El mensaje SHALL decir que los pares ya están separados y descontados del stock del taller.

#### Scenario: El taller aprueba el comprobante
- **GIVEN** un comprador con el bloque de tiempo del taller A visible
- **WHEN** el taller A aprueba el comprobante
- **THEN** el bloque del taller A desaparece y un mensaje avisa que su pago quedó confirmado

### Requirement: Desglose del envío en el resumen
El resumen del pedido SHALL desglosar el costo del envío en envío comunitario y envío aparte por taller, cuando la suma coincida con el envío del pedido. Una promoción de envío gratis SHALL indicar el monto de envío que cubre.

#### Scenario: Envío comunitario y aparte con envío gratis
- **GIVEN** un carrito de $60 con dos talleres en envío comunitario y uno aparte
- **WHEN** el comprador revisa el resumen
- **THEN** ve el envío comunitario, el envío aparte del tercer taller y la promoción con el monto que descuenta

### Requirement: Sonido de cobro con PayPal
Al confirmarse un pago con PayPal, la tienda SHALL reproducir un sonido de cobro si el comprador tiene activado el sonido.

#### Scenario: Pago aprobado
- **WHEN** PayPal aprueba el pago y el servidor lo registra
- **THEN** suena el cobro y la tienda sigue al pedido

### Requirement: Redirección tras el pago sin error visible
Cuando un comprobante o un pago con PayPal completen el pedido, la tienda SHALL llevar al comprador a su pedido sin mostrar «NEXT_REDIRECT» ni otro error.

#### Scenario: Último comprobante
- **WHEN** el comprador envía el comprobante del último taller pendiente
- **THEN** la tienda abre su pedido en «Mis pedidos» y no muestra ningún error

### Requirement: Enlace de verificación de 15 minutos
El enlace para verificar el correo de una cuenta nueva SHALL vencer a los 15 minutos, y el correo SHALL decirlo. Con el enlace vencido, y en la página que pide revisar el correo, la tienda SHALL permitir pedir un enlace nuevo con el correo de la cuenta. La respuesta SHALL ser la misma exista o no la cuenta, y el servidor SHALL limitar los pedidos por correo.

#### Scenario: Enlace vencido
- **GIVEN** Ana se registró hace 20 minutos y no abrió el correo
- **WHEN** abre el enlace de verificación
- **THEN** la tienda dice que el enlace venció y le ofrece pedir uno nuevo
- **AND** al escribir su correo recibe un enlace que vale 15 minutos

### Requirement: Carrito lateral con cabecera, pie y cantidades
El carrito lateral SHALL tener una cabecera fija, con el título y el botón para cerrarlo, y un pie fijo, con el total destacado y «Completar datos y reservar»; los pares se desplazan entre ellos. Cada par SHALL tener botones para disminuir y aumentar la cantidad y para quitarlo. El servidor SHALL validar las existencias de cada cambio y la tienda SHALL mostrar su error junto al par.

#### Scenario: Aumentar un par
- **GIVEN** un cliente con 1 par del Botín Urban en el carrito lateral
- **WHEN** pulsa «Aumentar»
- **THEN** la línea muestra 2 pares y el total del pie se actualiza

#### Scenario: Sin más existencias
- **GIVEN** un par cuyo taller no tiene más existencias
- **WHEN** el cliente pulsa «Aumentar»
- **THEN** la cantidad no cambia y el par muestra el motivo

### Requirement: Fecha de la cabecera del pedido en una fila
La fecha y hora de la cabecera del detalle del pedido SHALL ir en una sola fila, sin salto de línea, en pantallas desde 640 px de ancho.

#### Scenario: Pedido con fecha larga
- **WHEN** el comprador abre un pedido del miércoles 25 de noviembre de 2026
- **THEN** la fecha y la hora se leen en una sola fila bajo el código del pedido

### Requirement: Aviso de pago aprobado por el taller
Cuando un taller aprueba el comprobante de un pedido, la tienda SHALL abrir un modal que lo avise al comprador, en el detalle del pedido y en «Mis pedidos», sin recargar la página y una sola vez por pedido de taller en ese navegador. Un pago con PayPal, que no pasa por la revisión del taller, SHALL NOT abrir este aviso.

#### Scenario: Aprobación con la página abierta
- **GIVEN** un comprador con el detalle de su pedido abierto y el comprobante de GUSMAR en revisión
- **WHEN** GUSMAR aprueba el comprobante
- **THEN** en menos de un minuto se abre un modal con GUSMAR y «Pago aprobado»

### Requirement: Todos los pagos confirmados
Con el pago de todos los talleres vigentes confirmado y antes del despacho, el detalle del pedido SHALL mostrar el bloque «Todos los pagos fueron confirmados» en lugar de «Tu pago está en revisión», y SHALL mostrar una vez por pedido en ese navegador un aviso flotante arriba a la derecha.

#### Scenario: El último taller aprueba
- **GIVEN** un pedido de Wonderland y GUSMAR con el pago de Wonderland confirmado y el de GUSMAR en revisión
- **WHEN** GUSMAR aprueba el comprobante
- **THEN** el bloque dice «Todos los pagos fueron confirmados» y aparece el aviso flotante

### Requirement: WhatsApp del taller en los productos del pedido
En «Productos del pedido», la fila del nombre de cada taller SHALL tener una viñeta compacta de WhatsApp si el taller publica su número, con un mensaje que menciona el pedido del taller. Su nombre accesible SHALL ser «Escribir a {taller} por WhatsApp».

#### Scenario: Taller con WhatsApp
- **GIVEN** un pedido con pares de GUSMAR, que publica su WhatsApp
- **WHEN** el comprador abre el detalle
- **THEN** la fila de GUSMAR tiene la viñeta de WhatsApp, que abre el chat con el código del pedido

### Requirement: Comprobante comprimido de un solo archivo
El comprobante de cada pago SHALL admitir un solo archivo: una imagen PNG, JPG o WebP, o un PDF. Una imagen de más de 300 KB, o una WebP, SHALL comprimirse en el navegador a JPG de hasta 1600 px de lado mayor y 300 KB, y SHALL enviarse y guardarse la versión comprimida. La tienda SHALL mostrar el peso antes y después. Un PDF SHALL mantener el tope de 512 KB. Si se sueltan varios archivos, la tienda SHALL avisar y no adjuntar ninguno.

#### Scenario: Foto pesada
- **WHEN** el comprador adjunta una foto JPG de 1712 KB
- **THEN** ve «Imagen comprimida: 1712 KB → X KB», con X de 300 o menos, y puede enviar el comprobante

#### Scenario: Varios archivos
- **WHEN** el comprador suelta dos imágenes en el comprobante
- **THEN** ve «Sube un solo archivo: el comprobante de este pago.» y el comprobante queda sin archivo

#### Scenario: PDF pesado
- **WHEN** el comprador adjunta un PDF de 600 KB
- **THEN** ve que el PDF supera 512 KB y que puede subirlo como foto o captura

### Requirement: Página del taller sin enlace al catálogo mayorista
La página pública de un taller MUST NOT mostrar el enlace al catálogo mayorista, porque ya lista el catálogo del taller. El color de acento del taller SHALL seguir visible en su cabecera.

#### Scenario: Taller personalizado
- **WHEN** un comprador abre la página de un taller con colores propios
- **THEN** ve la cabecera con su franja de color de acento y no ve «Ver en el catálogo mayorista»

### Requirement: Campana de avisos del comprador
Con sesión iniciada, la cabecera SHALL mostrar una campana con los cambios de los pedidos movidos en los últimos 14 días (pago, alistamiento, despacho, entrega, cancelación y comprobante rechazado) y los strikes vigentes de ese plazo. La campana SHALL decir cuántos avisos hay sin descartar, también a un lector de pantalla, y cada aviso de un pedido SHALL llevar a su detalle.

#### Scenario: Despacho de un pedido
- **GIVEN** una compradora con un pedido que su taller acaba de despachar
- **WHEN** abre la campana
- **THEN** ve el aviso con el taller, el código del pedido y «Ver pedido»

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión abre la tienda
- **THEN** la cabecera no muestra la campana

### Requirement: Descartar avisos del comprador
Cada aviso de la campana SHALL poder descartarse con un botón o deslizándolo. Un aviso descartado no SHALL volver en ese navegador, salvo que el pedido cambie de estado.

#### Scenario: Descartar y avanzar
- **GIVEN** un comprador que descartó el aviso «Pago aprobado» de un pedido
- **WHEN** el taller despacha ese pedido
- **THEN** la campana muestra el aviso del despacho y no el del pago

### Requirement: Ayuda al elegir una contraseña
Los formularios que piden una contraseña nueva (crear cuenta, restablecerla, cambiarla y registrar un taller) SHALL mostrar mientras se escribe qué tan difícil es de adivinar, con una palabra y no solo con color, y qué le falta. La tienda SHALL exigir de 8 a 72 caracteres, como el servidor; el resto SHALL ser una sugerencia que no bloquea el envío. La contraseña no SHALL enviarse a ningún servicio para evaluarla.

#### Scenario: Palabra común con un año
- **WHEN** una persona escribe «Ecuador2024» al crear su cuenta
- **THEN** la tienda dice que es muy débil porque contiene «ecuador» y el año 2024
- **AND** puede enviar el formulario, porque cumple el largo exigido

#### Scenario: Contraseña corta
- **WHEN** escribe «abc»
- **THEN** la tienda dice que tiene 3 de los 8 caracteres exigidos y no envía el formulario

### Requirement: Búsqueda y sugerencia en la página 404
La página 404 SHALL mostrar la dirección pedida y, si se parece a una página de la tienda, SHALL sugerirla. SHALL tener un buscador de páginas y categorías que también lleve a buscar el texto en el catálogo, manejable con el teclado.

#### Scenario: Dirección mal escrita
- **WHEN** un visitante abre `/es/workshop`
- **THEN** recibe HTTP 404 y la página le sugiere «Ver talleres»

#### Scenario: Dirección que no se parece a ninguna
- **WHEN** abre una dirección sin parecido con las páginas de la tienda
- **THEN** la página no sugiere nada y conserva el buscador y los enlaces

### Requirement: Estado del pedido como sello
El detalle del pedido SHALL mostrar su estado actual como un sello con el texto del estado, y la confirmación de la compra SHALL llevar el sello «Confirmado» con la fecha. Al cambiar el estado con la página abierta, el sello SHALL cambiar sin recargar y anunciarse a un lector de pantalla. Con movimiento reducido el sello SHALL aparecer sin animación.

#### Scenario: El taller despacha
- **GIVEN** un comprador con el detalle de su pedido abierto
- **WHEN** el taller despacha el pedido
- **THEN** el sello pasa a «Despachado» sin recargar la página

### Requirement: Resumen de compra como recibo
El resumen del checkout, el detalle del pedido y la confirmación SHALL mostrar los montos como un recibo, con una fila por concepto, el total destacado y el código del pedido en texto. Las barras del recibo son decorativas y SHALL quedar ocultas para un lector de pantalla. El checkout no SHALL salirse a lo ancho en pantallas desde 280 px.

#### Scenario: Resumen en el celular
- **GIVEN** un comprador en el checkout con un celular de 390 px
- **WHEN** llega al paso de dirección
- **THEN** la página no se desplaza a lo ancho y el total se ve sin desplegar el resumen

### Requirement: Productos destacados en pila
Con tres o más productos destacados, la portada SHALL mostrarlos como una pila vertical con uno al frente, y junto a ella su taller, nombre, precio, enlace al detalle, favorito y WhatsApp si el taller lo tiene. El producto del frente SHALL poder cambiarse arrastrando la foto, con botones y con el teclado. La pila no SHALL cambiar sola ni impedir el desplazamiento de la página, y con movimiento reducido SHALL cambiar sin animación.

#### Scenario: Siguiente producto
- **GIVEN** la portada con 12 productos destacados y el primero al frente
- **WHEN** una persona pulsa «Producto siguiente»
- **THEN** ve la foto, el nombre y el precio del segundo
- **AND** un lector de pantalla anuncia «Producto 2 de 12» con su nombre

#### Scenario: Desplazar la página sobre la pila
- **GIVEN** el cursor o el dedo sobre la pila
- **WHEN** la persona se desplaza hacia abajo en la página
- **THEN** la página avanza y el producto del frente sigue siendo el mismo

#### Scenario: Arrastrar no abre el producto
- **WHEN** la persona arrastra la foto y la suelta
- **THEN** cambia el producto del frente y la página no navega

#### Scenario: Pocos productos
- **GIVEN** una tienda con dos productos destacados
- **WHEN** se abre la portada
- **THEN** los dos se ven lado a lado, sin pila

### Requirement: Descripción de la ficha con altura máxima
La descripción de la ficha del producto SHALL tener una altura máxima. Si no cabe, SHALL desplazarse en vertical dentro de su área, SHALL poder alcanzarse con el teclado y SHALL mostrar una señal de que hay más texto.

#### Scenario: Descripción larga
- **GIVEN** un producto con una descripción más alta que el área
- **WHEN** el cliente abre la ficha
- **THEN** las opciones y el botón de compra siguen a la misma altura, y la descripción se desplaza dentro de su área

### Requirement: Rueda de fotos en el inicio
El inicio SHALL abrir con una rueda de fotos de modelos del catálogo con foto y precio, en un orden distinto en cada carga. Cada foto SHALL mostrar el nombre y el precio del modelo y enlazar a su ficha. La rueda SHALL girar sola, detenerse con el cursor o el foco encima y tener un botón para pausarla. La rueda no SHALL impedir el desplazamiento de la página. Con movimiento reducido, la rueda no SHALL girar sola.

#### Scenario: Orden nuevo en cada carga
- **GIVEN** un catálogo con varios modelos con foto
- **WHEN** el comprador recarga el inicio
- **THEN** la rueda muestra los mismos modelos en otro orden, cada uno con su nombre y su precio

#### Scenario: Desplazar la página sobre la rueda
- **WHEN** el comprador gira la rueda del ratón con el cursor sobre las fotos
- **THEN** la página se desplaza y las fotos avanzan por la rueda

### Requirement: Cinta de talleres en el inicio
Bajo el hero, el inicio SHALL mostrar una cinta con una tarjeta por taller activo. Cada tarjeta SHALL mostrar el logo grande y centrado sobre el fondo de la página del taller, o sus iniciales si no tiene logo, el nombre, el lema o la dirección, los modelos publicados y el precio desde. Cada tarjeta SHALL enlazar a su taller. La cinta SHALL detenerse con el cursor o el foco y tener un botón para pausarla.

#### Scenario: Taller sin logo
- **GIVEN** un taller activo sin logo
- **WHEN** el comprador ve la cinta
- **THEN** el taller aparece con sus iniciales y su nombre

#### Scenario: Cifras del taller
- **GIVEN** Nike con 5 modelos publicados, el más barato a $31,25
- **WHEN** el comprador ve la cinta
- **THEN** la tarjeta de Nike dice «5 modelos» y «desde $31,25»

### Requirement: Categorías del inicio en acordeón
«¿Qué calzado buscas?» SHALL mostrar las categorías principales como un acordeón de imágenes: cada panel con una foto de la categoría, la cantidad de modelos y el precio más bajo, y enlace a la categoría. El panel SHALL abrirse con el cursor o con el foco. Una categoría sin modelos no SHALL aparecer.

#### Scenario: Abrir una categoría con el teclado
- **WHEN** el comprador enfoca el panel «Mujer» con Tab
- **THEN** el panel se abre con su foto, sus modelos y su precio más bajo

### Requirement: Foto de perfil del cliente
Un cliente con sesión SHALL poder subir, encuadrar y quitar su foto de perfil desde «Perfil». La foto elegida SHALL ser JPG, PNG o WebP de hasta 5 MB y SHALL encuadrarse en un círculo con arrastre o flechas, zoom de 1 a 3 y giros de 90 grados. El servidor SHALL aceptar solo un recorte de hasta 512 KB cuyos bytes coincidan con el tipo declarado y que mida de 64 a 4096 px por lado, y SHALL guardarlo como WebP de 320 px sin metadatos. Solo el dueño SHALL poder consultar su foto.

#### Scenario: Guardar una foto encuadrada
- **GIVEN** un cliente con sesión en «Perfil»
- **WHEN** elige una foto JPG, la mueve con las flechas, la gira y pulsa «Guardar la foto»
- **THEN** la tarjeta muestra la foto en círculo y el aviso «Foto de perfil guardada.»

#### Scenario: Archivo de otro tipo
- **WHEN** el cliente elige un GIF
- **THEN** la tarjeta indica «Usa una foto JPG, PNG o WebP.» y no abre el recorte

#### Scenario: Bytes que no coinciden con el tipo
- **WHEN** la Shop API recibe un JPEG declarado como PNG
- **THEN** rechaza la foto con «El archivo no es la imagen que dice ser. Elige otra foto.»

### Requirement: Registro con ayudas en los campos
El registro SHALL mostrar un ícono en cada campo, una marca cuando el correo tiene un formato válido y el aviso del tratamiento de datos con enlace a su página. La marca no SHALL consultar si el correo ya tiene cuenta. Mientras se envía, el botón SHALL mostrar un indicador de carga sin quedar deshabilitado.

#### Scenario: Correo con formato válido
- **WHEN** el visitante escribe «nuevo@ejemplo.com»
- **THEN** el campo muestra la marca de formato válido, sin consultar el servidor

### Requirement: Bandeja de carga del comprobante
El paso de pago SHALL ofrecer una zona para soltar el comprobante o buscarlo en el equipo. El archivo elegido SHALL aparecer en una tarjeta con su tipo (PDF o imagen), su nombre y su estado: leyendo con avance, comprimiendo, listo con el peso final, o error con el motivo. La tarjeta SHALL tener un botón para retirar el archivo y, tras un error de lectura, uno para reintentar. Las reglas de tipo y tamaño del comprobante no SHALL cambiar.

#### Scenario: Foto pesada comprimida
- **GIVEN** el comprador en el paso de pago con una reserva vigente
- **WHEN** suelta una foto de 3,7 MB
- **THEN** la tarjeta muestra que comprime y luego el peso antes y después de comprimir

#### Scenario: Archivo no admitido
- **WHEN** el comprador elige un GIF o un PDF de más de 512 KB
- **THEN** la tarjeta muestra el motivo y el comprobante no se envía

### Requirement: Estados vacíos y sin conexión ilustrados
El carrito lateral vacío SHALL mostrar una bolsa ilustrada, un título, una descripción y un enlace para explorar el calzado. La pila de avisos del comprador sin avisos SHALL mostrar una campana dormida. Sin conexión, la tienda SHALL mostrar un aviso «Sin conexión a internet» con un botón para reconectar, y al volver la red SHALL anunciar «Conectado» y retirar el aviso. Las ilustraciones no SHALL animarse en bucle.

#### Scenario: Se pierde la conexión
- **GIVEN** el comprador navegando la tienda
- **WHEN** el equipo pierde la conexión
- **THEN** aparece el aviso sin conexión y el botón «Reconectar» no lo retira mientras no haya red

#### Scenario: Vuelve la conexión
- **WHEN** la red vuelve
- **THEN** el aviso anuncia «Conectado» y se retira solo

### Requirement: Vitrina de modelos del taller
La página de un taller con dos o más modelos con foto SHALL mostrar bajo su encabezado una vitrina con hasta 6 de sus modelos en un orden distinto en cada carga. Cada miniatura SHALL mostrar el nombre y el precio; al pasar el cursor, enfocarla o moverse con las flechas, la vitrina SHALL mostrar la foto grande, la descripción y un enlace a la ficha del modelo.

#### Scenario: Taller con varios modelos
- **GIVEN** un taller con 5 modelos con foto
- **WHEN** el comprador abre la página del taller
- **THEN** la vitrina muestra los 5 modelos con nombre y precio, y al recargar cambia el orden

#### Scenario: Taller con un solo modelo
- **GIVEN** un taller con un solo modelo con foto
- **WHEN** el comprador abre la página del taller
- **THEN** la página no muestra la vitrina

### Requirement: Tarjeta de producto con disponibilidad y botón principal
Las tarjetas de producto de la tienda SHALL mostrar la foto en proporción 4:3, el taller dueño como enlace a su página, el nombre en dos líneas como máximo, el precio, la disponibilidad con ícono y texto, y el botón «Elegir talla» a lo ancho. El nombre SHALL ser el enlace a la ficha y SHALL abrirla también desde la foto. Con 5 pares o menos en total, la disponibilidad SHALL decir cuántos quedan. La tarjeta no SHALL mostrar calificaciones ni datos que la tienda no tenga.

#### Scenario: Producto disponible
- **GIVEN** un modelo con más de 5 pares a la venta
- **WHEN** el comprador ve su tarjeta en la búsqueda
- **THEN** la tarjeta muestra «Disponible» con un ícono de visto, el nombre lleva a su ficha y el botón «Elegir talla» abre el panel

#### Scenario: Producto agotado
- **GIVEN** un modelo sin existencias
- **WHEN** el comprador ve su tarjeta
- **THEN** la tarjeta muestra «Agotado» con un ícono, el botón «Agotado» está deshabilitado y el nombre sigue llevando a la ficha

#### Scenario: Pocas unidades
- **GIVEN** un modelo con 3 pares a la venta entre todas sus variantes
- **WHEN** el comprador ve su tarjeta
- **THEN** la tarjeta muestra «Quedan 3 pares» con un ícono de advertencia

### Requirement: Borde degradado al pasar el cursor
Al pasar el cursor o enfocar una tarjeta de producto, SHALL aparecer un borde con un degradado de colores y un resplandor detrás de la tarjeta. La transición no SHALL superar 500 ms ni repetirse en bucle, y con movimiento reducido el borde SHALL aparecer sin transición.

#### Scenario: Cursor sobre la tarjeta
- **WHEN** el comprador pasa el cursor sobre una tarjeta
- **THEN** aparece el borde degradado y se retira al salir

#### Scenario: Foco con teclado
- **WHEN** el comprador llega con Tab al botón de la tarjeta
- **THEN** la tarjeta muestra el borde degradado y el contorno de foco

### Requirement: Trabaja con nosotros en el inicio
El inicio SHALL mostrar la sección «Trabaja con nosotros» con los pasos del registro de un taller en el orden del formulario: confirmar Cevallos, negocio, tributación SRI, administrador, pagos y bancos, y revisión. La sección MUST NOT mostrar antetítulo, título, descripción ni la cinta con el texto «Trabaja con nosotros»; su título SHALL quedar solo para lectores de pantalla. SHALL terminar con un enlace a `/seller-registration`, y los lectores SHALL recibir los pasos como una lista.

#### Scenario: Registrarse desde la sección
- **WHEN** el comprador pulsa «Registrar mi taller» al final de la sección
- **THEN** se abre el registro de taller

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre la sección
- **THEN** anuncia los seis pasos en orden, con su número, título y descripción

### Requirement: Pasos que suben al desplazar
Al desplazar la página por «Trabaja con nosotros», los pasos SHALL subir uno a uno y apilarse siguiendo el desplazamiento, y la animación SHALL detenerse cuando la página deja de moverse. Ninguna animación SHALL repetirse en bucle. Con movimiento reducido, los pasos SHALL mostrarse como tarjetas fijas.

#### Scenario: Recorrer los pasos
- **WHEN** el comprador desplaza la página por la sección
- **THEN** los seis pasos suben uno a uno, se apilan y la animación se detiene cuando deja de desplazar

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador abre el inicio
- **THEN** los seis pasos aparecen como tarjetas fijas, sin animación

### Requirement: Elegir talla y agregar al carrito desde la tarjeta
El botón «Elegir talla» SHALL abrir un panel con las características que cambian entre las variantes del producto, como grupos de opciones, el precio de la combinación y el botón «Agregar al carrito». Las opciones sin existencias compatibles SHALL verse tachadas y no poder elegirse. El panel SHALL decir cuántos pares quedan de la combinación elegida, descontando los del carrito, y agregar un par validado por el servidor.

#### Scenario: Agregar un par
- **GIVEN** un comprador con sesión y un modelo con la talla 22 disponible
- **WHEN** elige la talla 22 en el panel y pulsa «Agregar al carrito»
- **THEN** el par se agrega, el contador del carrito sube y el botón dice «Agregado al carrito»

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión pulsa «Agregar al carrito» en el panel
- **THEN** el panel se cierra y se le pide iniciar sesión o registrarse, sin tocar el carrito

#### Scenario: Ya tiene todos los pares
- **GIVEN** el carrito ya tiene los 3 pares que quedan de una combinación
- **WHEN** el comprador elige esa combinación en el panel
- **THEN** el panel lo explica y el botón queda deshabilitado

### Requirement: Avisos del comprador sin repetir
La campana de avisos, el modal de despacho y el modal de pago aprobado SHALL mostrar cada pedido de taller una sola vez. Las consultas SHALL pedir solo los pedidos del comprador, sin los pedidos de taller que los componen. Descartar un aviso SHALL quitar solo ese aviso.

#### Scenario: Pedido con tres talleres despachados
- **GIVEN** un comprador con un pedido de tres talleres, los tres despachados
- **WHEN** abre la campana
- **THEN** la campana cuenta 3 avisos, uno por taller, y al descartar uno quedan 2

#### Scenario: Modal de despacho
- **GIVEN** el mismo pedido sin avisos previos en ese navegador
- **WHEN** el comprador abre «Mis pedidos»
- **THEN** el modal de despacho lista los tres talleres, cada uno una vez

### Requirement: Selección limpia al agregar al carrito
En la ficha del producto, cuando todos los pares pedidos se agregan al carrito, la tienda SHALL limpiar las características elegidas y quitarlas de la dirección sin dejar una entrada en el historial. Si el botón «Agregar al carrito» tenía el foco, este SHALL pasar al bloque de características. Mientras agrega, el botón SHALL seguir activo y anunciar que está ocupado.

#### Scenario: Agregar y elegir otra combinación
- **GIVEN** talla 40, color negro, capellada y suela elegidos
- **WHEN** el comprador pulsa «Agregar al carrito» y se agregan los pares
- **THEN** aparece «Agregado al carrito» y ninguna característica queda elegida

#### Scenario: Menos pares de los pedidos
- **GIVEN** una combinación con menos pares disponibles que los pedidos
- **WHEN** el comprador la agrega al carrito
- **THEN** se avisa cuántos pares se agregaron y la selección se queda

### Requirement: Tarjetas de talleres que se inclinan
En el listado de talleres, cada tarjeta SHALL inclinarse hacia el cursor del mouse, hasta 6 grados, y volver a su lugar cuando el cursor sale. Con pantalla táctil, lápiz o «reducir movimiento», la tarjeta MUST NOT moverse.

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador pasa el mouse por una tarjeta de taller
- **THEN** la tarjeta no se inclina

### Requirement: Calzado apoyado en la línea de los encabezados
Los encabezados de categoría y del catálogo SHALL apoyar cada zapato en la línea según el contorno de su foto, sin recortarlo. Si la foto no se puede medir, SHALL mostrarse completa. Si la foto no existe, SHALL usarse otro modelo de la misma subcategoría o el icono de calzado.

#### Scenario: Foto con márgenes
- **GIVEN** un modelo cuya foto de estudio deja un tercio de la imagen en blanco
- **WHEN** el comprador abre su categoría
- **THEN** la suela toca la línea y el blanco de la foto no se ve sobre el color del encabezado

#### Scenario: Foto con escena
- **GIVEN** un modelo fotografiado en la calle, sin fondo blanco
- **WHEN** el comprador abre su categoría
- **THEN** la foto se ve completa, sin recortes

### Requirement: Páginas de acceso en una sola pantalla
«Ingresar» SHALL mostrar el título, el correo, la contraseña, el botón, «Olvidé mi contraseña» y «Crear una cuenta» en la primera pantalla de un celular de 390 × 844. «Ingresar», «Olvidé mi contraseña» y «Restablecer contraseña» SHALL tener un título principal y sus textos en es, en y de.

#### Scenario: Ingresar en el celular
- **WHEN** el cliente abre «Ingresar» en un celular de 390 × 844
- **THEN** ve el formulario completo y los dos enlaces sin desplazarse

### Requirement: Datos escritos antes de que cargue la página
Los formularios de acceso SHALL conservar lo que el cliente escribió o su navegador completó antes de que la página terminara de cargar. Un formulario con contraseña MUST NOT enviarla en la dirección de la página.

#### Scenario: Conexión lenta
- **GIVEN** una conexión en la que la página tarda en cargar
- **WHEN** el cliente escribe su correo y su contraseña apenas aparece el formulario
- **THEN** los dos campos siguen llenos cuando la página termina de cargar, y al pulsar «Ingresar» entra a su cuenta

#### Scenario: Envío antes de cargar
- **WHEN** el cliente pulsa «Ingresar» antes de que la página termine de cargar
- **THEN** la dirección de la página no contiene su contraseña

#### Scenario: Error en un envío antes de cargar
- **GIVEN** un formulario de acceso enviado antes de que la página termine de cargar
- **WHEN** el servidor lo rechaza, por ejemplo por una contraseña incorrecta
- **THEN** la misma página se muestra completa con el mensaje del error, y su dirección lleva solo el código del error, nunca lo escrito
- **AND** un código que la página no conoce no muestra ningún mensaje

### Requirement: Tamaños para pantalla táctil
Con pantalla táctil, los campos, las listas y los botones SHALL medir 44 px de alto o más, y los enlaces 24 px o más. El texto SHALL medir 12 px o más. Los elementos de la barra de menús MUST NOT encimarse. Una fila que se desplaza de lado SHALL mostrar una señal de que hay más.

#### Scenario: Barra de menús
- **WHEN** el comprador abre la tienda en una pantalla de 390 px
- **THEN** las secciones terminan antes de los botones de sonido, idioma y tema, y la última visible se difumina para indicar que hay más

#### Scenario: Pestañas de la cuenta
- **GIVEN** un cliente en «Reputación» en una pantalla de 390 px
- **WHEN** se abre la página
- **THEN** la pestaña «Reputación» está a la vista y marcada

### Requirement: Modal del reclamo con cabecera y pie fijos
El modal «Reclamo a un taller» no SHALL pasar del alto ni del ancho de la pantalla. El título y los botones SHALL quedar fijos y solo el cuerpo SHALL desplazarse en vertical. Un error al enviar SHALL verse sin desplazar el cuerpo.

#### Scenario: Celular en horizontal
- **GIVEN** una pantalla de 594 × 382 px
- **WHEN** el cliente abre «Presentar un reclamo»
- **THEN** ve el título y los botones «Cancelar» y «Enviar reclamo», y desplaza el cuerpo para llegar a los demás campos

### Requirement: Productos relacionados debajo del producto
La ficha SHALL mostrar «Productos relacionados» justo debajo del producto, con hasta 12 modelos en un carrusel y sin el producto de la página. SHALL partir de su categoría más específica y, con menos de 4, completarse con la que la contiene. La categoría general solo SHALL usarse si las demás no tienen otro producto. Sin relacionados, la sección no SHALL mostrarse.

#### Scenario: Bota única en su categoría
- **GIVEN** una bota que es el único modelo de «Botas» y está en «Hombre»
- **WHEN** el comprador abre su ficha
- **THEN** ve debajo del producto otros modelos de «Hombre» y ninguno de «Niños»

### Requirement: Número de orden y grupos en «Mis pedidos»
«Mis pedidos» SHALL mostrar en la primera columna el número de orden de cada compra, que empieza en 1 con la primera del cliente y no cambia, con su código y un badge por taller con sus pares y cómo quedó. La lista SHALL ir de la compra más reciente a la más antigua.

#### Scenario: Compra de varios talleres
- **GIVEN** la compra 40 de un cliente, con 2 pares de Wonderland y 1 de Calzado Janmart
- **WHEN** abre «Mis pedidos»
- **THEN** la primera fila dice «#40» y tiene los badges «Wonderland 2 pares» y «Calzado Janmart 1 par»

### Requirement: Pedidos según quién los canceló
«Mis pedidos» SHALL filtrar las compras en «Confirmados», «Cancelados por el taller» y «Cancelados por mí», y en «Por confirmar» mientras haya alguna que espera el pago. Una compra SHALL estar en el grupo de cada uno de sus talleres. Es del cliente la cancelación de una reserva que venció sin comprobante; con un comprobante enviado, es del taller.

#### Scenario: Reserva vencida sin pagar
- **GIVEN** una compra cuya reserva venció sin que el cliente enviara el comprobante
- **WHEN** el cliente abre «Cancelados por mí»
- **THEN** la encuentra ahí y no en «Cancelados por el taller»

#### Scenario: Un taller pagado y otro que rechazó
- **GIVEN** una compra con un taller pagado y otro que rechazó el comprobante
- **WHEN** el cliente recorre los grupos
- **THEN** la encuentra en «Confirmados» y en «Cancelados por el taller»

### Requirement: Dirección con encabezado y pie fijos
El modal para agregar o editar una dirección en «Mi cuenta» SHALL caber en la pantalla, con el título y los botones siempre a la vista; solo los campos SHALL desplazarse.

#### Scenario: Pantalla baja
- **WHEN** el cliente abre «Agregar dirección» en una pantalla de 500 px de alto y baja hasta el teléfono
- **THEN** sigue viendo el título, «Cancelar» y «Guardar dirección»
