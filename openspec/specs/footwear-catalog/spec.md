# Catálogo de calzado

## Purpose
Especificar los datos del modelo de calzado que se administran en la ficha del producto.

## Requirements

### Requirement: RNF-MV-02 Filtros JSONB indexados
La búsqueda SHALL aceptar `SearchInput.footwear` con talla, color, capellada y suela. Todos los atributos seleccionados SHALL coincidir en una misma variante activa y publicada en el canal actual. Los atributos SHALL persistirse en una proyección JSONB por variante, consultada mediante contención `@>` e índice GIN `jsonb_path_ops`. El producto MUST NOT tener horma; el filtro `horma` heredado SHALL ignorarse y sus valores SHALL estar vacíos.

#### Scenario: Actualización de los atributos indexados
- **WHEN** se guardan cambios de atributos de una variante
- **THEN** La proyección SHALL actualizarse en la misma transacción que los colores, materiales, opciones, nombres y vínculos de variante, incluidas bajas de opciones. Los materiales del modelo solo SHALL servir como alternativa cuando existe un único material y la variante no especifica otro. Los rangos de tallas y materiales ofrecidos por el modelo no SHALL inventar combinaciones inexistentes.

#### Scenario: Filtros combinados y paginación
- **WHEN** el comprador modifica los filtros del catálogo
- **THEN** Los filtros SHALL conservar texto, facetas, colecciones, agrupación y precios de la búsqueda. El storefront SHALL ofrecer los filtros en búsqueda y colecciones y reiniciar la paginación al cambiarlos. Sin atributos seleccionados SHALL conservarse la estrategia nativa.

#### Scenario: Atributos de variantes diferentes
- **GIVEN** un modelo con talla 38 de cuero y talla 39 sintética
- **WHEN** el comprador filtra talla 39 y cuero
- **THEN** ese modelo no se devuelve por combinar atributos de variantes distintas

#### Scenario: Retirada de publicación
- **WHEN** una variante se deshabilita, se da de baja o se retira del canal
- **THEN** el filtro deja de mostrarla aunque la actualización del índice de texto aún esté pendiente

#### Scenario: Plan y latencia
- **GIVEN** un conjunto de variantes de volumen y selectividad documentados
- **WHEN** se ejecuta una consulta combinada
- **THEN** se verifica mediante EXPLAIN ANALYZE el uso efectivo de GIN, sin forzar el planificador, y se mide un p95 objetivo de 85 ms
- **AND** el informe identifica muestras, calentamiento, infraestructura y exclusiones; una medición SQL o interna no se presenta como latencia HTTP de producción

### Requirement: Código del modelo
El producto SHALL admitir un código de modelo independiente del SKU de sus variantes. Dos productos no eliminados de un almacén MUST NOT compartir código, sin distinguir mayúsculas ni espacios de más. La ficha SHALL avisar del código repetido mientras se escribe y SHALL detener el guardado; el servidor SHALL rechazarlo al crear o guardar la ficha. La copia de un producto SHALL recibir un código libre.

#### Scenario: Identificación de un modelo
- **GIVEN** un producto con código `HN-05`
- **WHEN** el administrador consulta su ficha y sus variantes
- **THEN** el código del modelo se conserva separado de los SKU de las variantes

#### Scenario: Código de otro producto del almacén
- **GIVEN** un producto del almacén con código `CU-01`
- **WHEN** el almacenista escribe `cu-01` en otro producto
- **THEN** el campo dice qué producto lo usa, con un enlace, y la ficha no se guarda

#### Scenario: Dos guardados a la vez
- **WHEN** dos personas guardan a la vez el mismo código en dos productos del almacén
- **THEN** uno se guarda y el otro recibe el aviso de código repetido

#### Scenario: El mismo código en otro almacén
- **WHEN** un almacén usa un código que ya usa otro almacén
- **THEN** la ficha se guarda

#### Scenario: Duplicar un producto
- **WHEN** el almacenista duplica el producto con código `CU-01`
- **THEN** la copia se crea con `CU-01-copia`

### Requirement: Clasificación de calzado
El producto SHALL permitir elegir género, tipo y estilo; el tipo SHALL ofrecer Adulto, Teen, Niño e Infantil. Estos campos SHALL estar en el bloque «Clasificación» de la columna derecha de la ficha. El selector de estilo SHALL ofrecer todos los estilos visibles del taller, comunes y propios, primero los sugeridos para el tipo o el género, y el estilo actual aunque esté oculto.

#### Scenario: Edición de la clasificación
- **GIVEN** un producto abierto en el administrador
- **WHEN** el administrador elige género, tipo y estilo en el bloque «Clasificación»
- **THEN** la ficha conserva esas elecciones para el producto

#### Scenario: Estilos de un producto Teen
- **GIVEN** un taller con 11 estilos visibles
- **WHEN** el administrador elige el tipo Teen y abre el selector de estilo
- **THEN** ve los 11, primero los sugeridos para Teen

### Requirement: Materiales y rangos disponibles
El producto SHALL permitir seleccionar materiales de capellada y suela, y los rangos de tallas que se ofrecen para ese modelo: los comunes 21–26, 27–36 y 37–45 (con el desde/hasta que haya ajustado el taller) y los rangos propios del taller.

#### Scenario: Restricción de oferta
- **GIVEN** un producto con un único rango y materiales seleccionados
- **WHEN** se preparan sus opciones de variante
- **THEN** se ofrecen solo las tallas y materiales seleccionados en ese producto

#### Scenario: Rango propio
- **GIVEN** el taller creó el rango «Bebé» de 16 a 20
- **WHEN** lo elige en un producto y prepara sus variantes
- **THEN** se ofrecen las tallas 16 a 20

### Requirement: Combinaciones de color del producto
El producto SHALL permitir hasta 20 combinaciones de uno a tres colores; cada combinación requiere nombre y código del color primario, y los colores adicionales requieren nombre y código. Cada color SHALL elegirse con un selector con búsqueda sobre la paleta del taller, que copia su nombre y su tono; un color que el producto ya tiene fuera de la paleta SHALL seguir disponible. El servidor SHALL rechazar más de 20 combinaciones.

#### Scenario: Combinación de tres colores
- **GIVEN** una combinación con color primario y secundario completos
- **WHEN** el administrador añade un color terciario de la paleta
- **THEN** la combinación queda disponible para variantes de ese producto

#### Scenario: Combinación incompleta
- **GIVEN** una combinación sin código primario o con un color adicional incompleto
- **WHEN** el administrador intenta guardar el producto
- **THEN** se rechaza la combinación y se indica qué dato falta

#### Scenario: Tope de combinaciones
- **GIVEN** un producto con 20 combinaciones
- **WHEN** el administrador mira el bloque
- **THEN** «Agregar color» no agrega más y se lee «20 de 20 combinaciones. Llegaste al máximo.»

### Requirement: Pestañas de las combinaciones de color
Cada combinación de color SHALL admitir un nombre opcional de hasta 40 caracteres. El bloque «Combinaciones de color» SHALL mostrar una pestaña por combinación, con su nombre o «Color 1», «Color 2», …, y marcar la que tenga incompleto el color primario. Las pestañas SHALL ocupar su propia fila y no tapar «Agregar color».

#### Scenario: Agregar un color
- **WHEN** el administrador pulsa «Agregar color»
- **THEN** aparece la pestaña «Color N» seleccionada, vacía

#### Scenario: Combinación con nombre
- **WHEN** el administrador escribe «Clásico» como nombre de la combinación 2
- **THEN** la pestaña se llama «Clásico» y al crear una variante la combinación se lee «Clásico (Negro / Blanco)»

### Requirement: Opciones derivadas del producto
Los grupos de opciones de color, talla, capellada y suela SHALL derivarse de la configuración de cada producto y sincronizarse al gestionar sus variantes.

#### Scenario: Producto nuevo con opciones propias
- **GIVEN** un producto con combinaciones, rangos y materiales configurados
- **WHEN** el administrador abre la gestión de variantes
- **THEN** dispone de opciones específicas de ese producto sin administrarlas desde el menú global de grupos de opciones

### Requirement: Categorías por la clasificación del producto
Las categorías de calzado SHALL armarse con el Género, Tipo y Estilo que el taller elige en la ficha del producto, sin asignar facetas a mano. Un producto sin tipo SHALL contar como Adulto y uno sin género como Unisex. Al cambiar la clasificación de un producto, SHALL cambiar sus categorías sin pasos manuales.

#### Scenario: Reparto por categoría
- **WHEN** el comprador abre una categoría
- **THEN** Hombre y Mujer muestran el calzado de su género y el Unisex, de tipo Adulto o Teen
- **AND** Niños muestra el tipo Niño, Infantil el tipo Infantil y cada subcategoría agrega su estilo

#### Scenario: Calzado unisex de adulto
- **GIVEN** un producto activo con género Unisex y tipo Adulto, estilo Zapatillas
- **WHEN** el comprador abre Hombre, Mujer, «Hombre - Zapatillas» o Niños
- **THEN** lo encuentra en las tres primeras y no en Niños

#### Scenario: Clasificación incompleta
- **GIVEN** un producto con género Hombre y sin tipo
- **WHEN** el comprador abre Hombre
- **THEN** lo encuentra, porque sin tipo cuenta como Adulto

#### Scenario: Categorías sembradas con facetas
- **GIVEN** una categoría sembrada que aún filtra por las facetas «Tipo de Calzado» o «Tipo de Estilo»
- **WHEN** se despliega la versión y arranca el servidor
- **THEN** la categoría pasa a filtrar por la clasificación del producto y su contenido se recalcula
- **AND** las colecciones con otros filtros no cambian

### Requirement: Valores de filtros por categoría o taller
`footwearFilterValues` SHALL aceptar una categoría o un taller y devolver solo los valores de sus variantes activas en el canal. SHALL devolver los colores que registraron los talleres, con el valor que filtra, el nombre más usado y el código hexadecimal más usado, si es válido.

#### Scenario: Colores de una categoría
- **GIVEN** variantes de Niños registradas como Verde `#2e8b57` y Negro `#000000`
- **WHEN** la tienda pide los valores de Niños
- **THEN** recibe Verde y Negro con sus códigos, sin códigos sueltos ni colores de otras categorías

#### Scenario: Categoría inválida
- **WHEN** se pide una categoría o un taller de más de 200 caracteres
- **THEN** la API responde con un error de entrada

### Requirement: Búsqueda con varias tallas
La búsqueda SHALL aceptar varias tallas en `SearchInput.footwear.tallas`, hasta 30, y devolver el calzado con una variante que tenga alguna de ellas y, a la vez, los demás atributos elegidos. Cada condición SHALL poder usar el índice GIN de la proyección.

#### Scenario: Dos tallas
- **GIVEN** un modelo con talla 38 de cuero y otro con talla 40 de cuero
- **WHEN** el comprador busca las tallas 38 y 40 con capellada cuero
- **THEN** obtiene los dos modelos

#### Scenario: Atributos en variantes distintas
- **GIVEN** un modelo con talla 38 sintética y talla 40 de cuero
- **WHEN** el comprador busca la talla 38 con capellada cuero
- **THEN** ese modelo no se devuelve

### Requirement: Búsqueda por estilo del producto
La búsqueda de calzado SHALL filtrar por el estilo que el taller eligió en el producto (`footwear.estilo`), combinado con los demás filtros. `footwearFilterValues` SHALL devolver los estilos con productos en el mismo alcance (canal, categoría o taller) en el orden del catálogo. Un estilo desconocido MUST NOT producir un error: no devuelve resultados.

#### Scenario: Estilo y talla
- **GIVEN** tres zapatillas en Hombre, una de ellas en talla 38
- **WHEN** se busca en Hombre con estilo Zapatillas y talla 38
- **THEN** el resultado tiene un único modelo

#### Scenario: Estilo desconocido
- **WHEN** se busca con un estilo que no existe
- **THEN** la búsqueda devuelve cero resultados sin error

### Requirement: Búsqueda por término
La búsqueda de la tienda y la del catálogo Mayorista B2B SHALL usar la misma regla. Cada palabra del término SHALL aparecer en el nombre, la variante, el SKU, el código del modelo (con o sin guion), el estilo, el tipo, el género o la descripción del producto, sin distinguir mayúsculas ni tildes y aceptando plurales simples. Unisex SHALL contar para hombre y para mujer, y un producto sin tipo como Adulto. El término MUST NOT interpretarse como comodín ni como SQL.

#### Scenario: Código y sin tildes
- **WHEN** el comprador busca «ox10» o «clasico»
- **THEN** encuentra «Oxford Clásico» (código OX-10)

#### Scenario: Estilo, tipo y género combinados
- **WHEN** el comprador busca «zapatilla niño» o «botas hombre»
- **THEN** obtiene la Zapatilla Infantil Light (tipo Niño) o la Bota Trekking (Unisex, estilo Botas), respectivamente

#### Scenario: Término con filtros
- **GIVEN** el término «zapatilla» con la talla 38 o en la categoría Hombre
- **WHEN** se busca
- **THEN** se combinan el término y los filtros, y funcionan el orden y la paginación

### Requirement: Búsqueda con varias suelas
La búsqueda SHALL aceptar varias suelas en `SearchInput.footwear.suelas`, hasta 10, y devolver el calzado con una variante que tenga alguna de ellas, junto con las tallas y los demás atributos elegidos. Las tallas y las suelas SHALL evaluarse como grupos (alguna talla y alguna suela de la misma variante), sin multiplicar las condiciones, y cada condición SHALL poder usar el índice GIN de la proyección.

#### Scenario: Dos suelas
- **GIVEN** seis modelos con suela de caucho y tres con TR, uno de ellos con ambas
- **WHEN** el comprador busca las suelas caucho y TR
- **THEN** obtiene los ocho modelos distintos

#### Scenario: Demasiadas suelas
- **WHEN** se piden once suelas
- **THEN** la API rechaza la búsqueda con «Elige hasta 10 suelas»

### Requirement: Ficha del producto por bloques
La ficha del producto SHALL mostrar Nombre, Slug y Código en una fila alineada, y «Combinaciones de color» y «Precios» como bloques propios. «Precios» SHALL ocupar el ancho completo al final de la ficha, debajo de la columna principal y de la lateral. A la derecha SHALL mostrar «Peso por par con caja», «Clasificación» y «Fotos», sin «Valores de faceta». Un producto nuevo SHALL empezar habilitado. Al guardar el producto, los bloques de variantes SHALL usar sus datos nuevos sin recargar la página.

#### Scenario: Color nuevo y variantes
- **GIVEN** un producto con variantes y el color Negro
- **WHEN** el administrador agrega «Color 2» Rojo y pulsa «Actualizar»
- **THEN** «Gestionar variantes» ofrece Negro y Rojo

### Requirement: Modales del dashboard dentro de la pantalla
Ningún modal del dashboard SHALL ser más alto que la pantalla; el modal «Insertar imagen» de la descripción y los de valores del taller SHALL mantener fijos su título y sus botones, y desplazar solo su contenido.

#### Scenario: Insertar imagen en una pantalla baja
- **WHEN** el administrador abre «Insertar imagen» en la descripción con una ventana de 560 px de alto
- **THEN** el modal cabe en la pantalla, el título y «Insertar» quedan a la vista y su contenido se desplaza por dentro

#### Scenario: Muchos valores del taller
- **GIVEN** un taller con 30 capelladas
- **WHEN** el administrador abre «Administrar» capelladas
- **THEN** el título y «Cerrar» quedan a la vista y solo la lista se desplaza

### Requirement: Valores propios de cada taller
Cada taller SHALL poder agregar estilos, suelas, capelladas y rangos de talla propios, y ajustar los rangos comunes. Estos valores SHALL NOT verse ni usarse en otros talleres. El servidor SHALL rechazar un producto con un valor que no sea común ni del taller del canal activo, o un común que el taller eliminó. SHALL rechazar también un nombre repetido, tallas fuera de 15 a 50, y un rango que comparta tallas con otro. Un valor que usa un producto vigente o sus variantes SHALL NOT eliminarse.

#### Scenario: Suela propia
- **WHEN** el taller agrega la suela «Poliuretano» y la elige en un producto
- **THEN** el producto se guarda con esa suela

#### Scenario: Valor de otro taller
- **GIVEN** la suela «Poliuretano» existe solo en otro taller
- **WHEN** este taller intenta guardar un producto con ella
- **THEN** se rechaza con ««Poliuretano» no es una suela de tu taller…»

#### Scenario: Rangos que se cruzan
- **WHEN** el taller crea «Juvenil» de 30 a 35
- **THEN** se rechaza con «Se cruza con Mediano (27–36). Ajusta primero ese rango para que no compartan tallas.»

#### Scenario: Valor en uso
- **GIVEN** dos productos del taller usan la suela «Poliuretano»
- **WHEN** el taller intenta eliminarla
- **THEN** se rechaza indicando que 2 productos la usan en sus datos o en sus variantes

### Requirement: Datos obligatorios de la ficha del producto
Al crear un producto o guardar su ficha, el dashboard y el servidor SHALL exigir nombre, código, género, tipo, estilo, al menos una foto, al menos una combinación de color, precio base mayor que cero, al menos un rango de talla, una capellada y una suela, y el peso por par con caja. El dashboard SHALL listar lo que falta con un enlace a cada bloque y marcar cada campo. Habilitar o deshabilitar desde la lista de productos SHALL NOT exigir estos datos.

#### Scenario: Producto sin foto ni peso
- **WHEN** el administrador intenta crear un producto sin fotos y sin peso
- **THEN** no se guarda y se indica «Falta completar: peso por par con caja y al menos una foto.»

#### Scenario: Producto anterior incompleto
- **GIVEN** un producto anterior sin peso
- **WHEN** el administrador lo deshabilita desde la lista
- **THEN** el cambio se guarda

### Requirement: Fotos del producto
Un producto SHALL tener como máximo 4 fotos. El bloque «Fotos» SHALL permitir elegir la principal, cambiar el orden y quitar fotos, y SHALL NOT agregar más de las que caben. El servidor SHALL rechazar un producto con más de 4 fotos al crearlo, al cambiar sus fotos o al guardar la ficha. Habilitar, deshabilitar o asignar a un canal SHALL NOT revisar el número de fotos.

#### Scenario: Elegir seis fotos
- **GIVEN** un producto con 2 fotos
- **WHEN** el administrador elige 4 fotos más
- **THEN** se agregan 2 y se indica que solo caben 4

#### Scenario: Producto anterior con más de 4 fotos
- **GIVEN** un producto anterior con 5 fotos
- **WHEN** el administrador lo deshabilita desde la lista
- **THEN** el cambio se guarda
- **AND** al guardar su ficha se indica que tiene 5 fotos y solo caben 4

### Requirement: Combinaciones de color sin repetir
Una combinación de color SHALL NOT repetir a una anterior por sus nombres (sin distinguir mayúsculas ni tildes) ni por sus códigos (#000, #000000 y rgb(0,0,0) son el mismo color). El dashboard y el servidor SHALL rechazarla.

#### Scenario: Combinación repetida por códigos
- **GIVEN** «Color 1» Negro #000000
- **WHEN** el administrador guarda «Color 2» Azabache con rgb(0,0,0)
- **THEN** se rechaza con «El Color 2 repite al Color 1 (mismos códigos). Cambia un color o quita la combinación.»

### Requirement: Variantes desde «Gestionar variantes»
Un producto sin variantes SHALL llevar a «Gestionar variantes» en lugar de crearlas dentro de la ficha, y al crear un producto SHALL abrirse esa página. Los contadores numéricos de la ficha SHALL tener botones para restar y sumar y responder a las flechas del teclado.

#### Scenario: Producto recién creado
- **WHEN** el administrador crea un producto completo
- **THEN** se abre «Gestionar variantes» de ese producto

### Requirement: Visibilidad y eliminación de valores comunes
Cada taller SHALL poder elegir qué valores, comunes o propios, aparecen en las listas de la ficha, y eliminar los comunes solo para su taller y restaurarlos. Un valor oculto SHALL seguir siendo válido en los productos que ya lo tienen. Un común en uso por un producto vigente o sus variantes vigentes SHALL NOT eliminarse hasta que se eliminen o dejen de usarlo. «Otro» SHALL NOT ofrecerse como capellada; sigue válido en los productos que ya lo tienen.

#### Scenario: Ocultar un valor común
- **WHEN** el taller desmarca «TR» en «Administrar» suelas
- **THEN** «TR» no aparece en la lista de suelas de un producto nuevo, y sigue en los productos que ya la tienen

#### Scenario: Eliminar un valor común en uso por una variante
- **GIVEN** una variante vigente usa la capellada «Cuero»
- **WHEN** el taller intenta eliminar «Cuero»
- **THEN** se rechaza hasta que esa variante y su producto se eliminen o dejen de usarla

### Requirement: Página del catálogo público en caché breve
El catálogo público SHALL guardar hasta 10 segundos la página sin stock (modelos, variantes, totales, talleres y filtros) por canal, idioma, moneda y entrada. En cada solicitud SHALL leer el stock vendible, los umbrales de venta, las perchas con saldo y el estado del taller dueño. Una consulta con filtro de disponibilidad SHALL NOT usar la página guardada. Un cambio de producto, variante, precio, opción, colección, foto, canal o estado del taller SHALL invalidarla.

#### Scenario: Stock al día con la página guardada
- **GIVEN** la portada guardada hace 3 segundos con una variante de 5 pares
- **WHEN** se vende el último par y se vuelve a pedir la portada
- **THEN** la variante aparece sin pares disponibles

#### Scenario: Taller suspendido
- **GIVEN** la portada guardada con modelos de un taller
- **WHEN** el administrador suspende el taller
- **THEN** la siguiente consulta ya no muestra sus modelos

### Requirement: Catálogo público con existencias registradas
El catálogo público SHALL mostrar solo variantes a las que el almacén ya les registró existencias alguna vez, es decir, con al menos un movimiento de stock. Un producto sin variantes con movimientos SHALL NOT aparecer. Un producto agotado, con movimientos y sin pares disponibles, SHALL seguir visible.

#### Scenario: Producto recién creado
- **GIVEN** un producto con variantes y sin ningún ingreso de existencias
- **WHEN** un comprador abre la portada o busca su nombre
- **THEN** el producto no aparece

#### Scenario: Producto agotado
- **GIVEN** un producto cuyo último par se vendió
- **WHEN** un comprador abre la portada
- **THEN** el producto aparece como agotado

### Requirement: Paleta de colores del taller
Cada taller SHALL tener una paleta de colores: los doce predefinidos más los propios, cada uno con su tono en HEX, que ningún otro taller ve. Un color propio SHALL tener un tono válido y un nombre que no repita otro de la paleta. Un color en uso en las combinaciones del taller SHALL NOT cambiar de nombre ni eliminarse; su tono sí puede cambiar.

#### Scenario: Color propio
- **WHEN** el taller agrega «Vino» con rgb(139, 30, 63)
- **THEN** la paleta guarda «Vino» con #8b1e3f y los selectores de color lo ofrecen

#### Scenario: Color común
- **WHEN** el taller elimina «Morado» de su paleta sin productos que lo usen
- **THEN** «Morado» deja de ofrecerse solo en ese taller y puede restaurarse

#### Scenario: Color en uso
- **GIVEN** dos productos del taller usan «Vino» en sus combinaciones
- **WHEN** el taller intenta renombrarlo a «Burdeos»
- **THEN** se rechaza indicando que 2 productos lo usan y que puede cambiar su tono o crear un color nuevo

### Requirement: Colores de la paleta del taller en las variantes
El color de una variante SHALL admitir cualquier nombre de la paleta del taller, de hasta 60 caracteres, con un máximo de 3 colores por variante. No SHALL limitarse a una lista fija de colores.

#### Scenario: Color propio del taller
- **WHEN** el almacén crea variantes de una combinación con el color «Aqua Marina» de su paleta
- **THEN** las variantes se crean sin error de validación

### Requirement: Tono copiable y rangos por combinación
Cada color de una combinación SHALL tener un botón para copiar su tono. Cada combinación SHALL poder limitarse a algunos rangos de talla del producto; sin rangos marcados, se fabrica en todos.

#### Scenario: Combinación solo en un rango
- **WHEN** el almacén marca solo el rango «Pequeño» en una combinación
- **THEN** «Gestionar variantes» no ofrece las tallas de los demás rangos para esa combinación

### Requirement: «Gestionar variantes» con muchas variantes
«Gestionar variantes» SHALL leer las variantes de la tabla, con su SKU, sus opciones y su stock en el canal, en una sola consulta, sin importar cuántas tenga el producto.

#### Scenario: Producto con 675 variantes
- **GIVEN** un producto con 675 variantes
- **WHEN** el almacenista abre «Gestionar variantes»
- **THEN** la tabla se arma con una sola consulta de variantes y muestra las 675 con su stock

### Requirement: Tamaño de las imágenes de la descripción
«Insertar imagen» SHALL ofrecer tres formas de elegir el tamaño: pequeña, mediana o grande; un control deslizante que mantiene la proporción; o ancho y alto exactos, con opción de mantener la proporción. Los tamaños proporcionales MUST NOT ampliar la foto más allá de su tamaño real. El editor y la tienda SHALL mostrar la imagen con la misma forma, recortando lo que sobra en lugar de deformarla.

#### Scenario: Foto recién elegida
- **WHEN** el almacenista elige una foto de 3000 × 2000
- **THEN** el modal propone «Mediana», de 320 × 213 px

#### Scenario: Control deslizante
- **WHEN** el almacenista elige «Proporcional» y mueve el control a 450 px
- **THEN** el alto pasa a 300 px

#### Scenario: Medida exacta
- **WHEN** el almacenista quita «Mantener la proporción» y escribe 300 × 120
- **THEN** la imagen ocupa 300 × 120 px en el editor y en la tienda, recortada y sin deformarse

#### Scenario: Pantalla angosta
- **WHEN** un comprador abre la descripción en un celular más angosto que la imagen
- **THEN** la imagen se reduce al ancho de la pantalla y conserva su forma
