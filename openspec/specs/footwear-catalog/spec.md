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
El producto SHALL admitir un código de modelo independiente del SKU de sus variantes.

#### Scenario: Identificación de un modelo
- **GIVEN** un producto con código `HN-05`
- **WHEN** el administrador consulta su ficha y sus variantes
- **THEN** el código del modelo se conserva separado de los SKU de las variantes

### Requirement: Clasificación de calzado
El producto SHALL permitir elegir género, tipo y estilo; el tipo SHALL ofrecer Adulto, Teen, Niño e Infantil. Estos campos SHALL estar en el bloque «Clasificación» de la columna derecha de la ficha.

#### Scenario: Edición de la clasificación
- **GIVEN** un producto abierto en el administrador
- **WHEN** el administrador elige género, tipo y estilo en el bloque «Clasificación»
- **THEN** la ficha conserva esas elecciones para el producto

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
El producto SHALL permitir varias combinaciones de uno a tres colores; cada combinación requiere nombre y código del color primario, y los colores adicionales requieren nombre y código. El bloque «Combinaciones de color» SHALL mostrar una pestaña por combinación («Color 1», «Color 2», …) y marcar la que tenga incompleto el color primario.

#### Scenario: Combinación de tres colores
- **GIVEN** una combinación con color primario y secundario completos
- **WHEN** el administrador añade un color terciario con nombre y código
- **THEN** la combinación queda disponible para variantes de ese producto

#### Scenario: Combinación incompleta
- **GIVEN** una combinación sin código primario o con un color adicional incompleto
- **WHEN** el administrador intenta guardar el producto
- **THEN** se rechaza la combinación y se indica qué dato falta

#### Scenario: Agregar un color
- **WHEN** el administrador pulsa «Agregar color»
- **THEN** aparece la pestaña «Color N» seleccionada, vacía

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
La ficha del producto SHALL mostrar Nombre, Slug y Código en una fila alineada, y «Combinaciones de color» y «Precios» como bloques propios con los mismos márgenes que los demás. Un producto nuevo SHALL empezar habilitado. Ningún modal del dashboard SHALL ser más alto que la pantalla. Al guardar el producto, los bloques de variantes SHALL usar sus datos nuevos sin recargar la página.

#### Scenario: Color nuevo y variantes
- **GIVEN** un producto sin variantes con el color Negro
- **WHEN** el administrador agrega «Color 2» Rojo y pulsa «Actualizar»
- **THEN** «Variantes de producto» ofrece Negro y Rojo

#### Scenario: Insertar imagen en una pantalla baja
- **WHEN** el administrador abre «Insertar imagen» en la descripción con una ventana de 560 px de alto
- **THEN** el modal cabe en la pantalla, se puede cerrar y su contenido se desplaza por dentro

### Requirement: Valores propios de cada taller
Cada taller SHALL poder agregar estilos, suelas, capelladas y rangos de talla propios, y ajustar el desde/hasta de los rangos comunes. Estos valores SHALL NOT verse ni usarse en otros talleres. El servidor SHALL rechazar un producto con un valor que no sea común ni del taller del canal activo. SHALL rechazar también un nombre repetido, tallas fuera de 15 a 50, y un rango que comparta tallas con otro. Un valor usado en productos del taller SHALL NOT eliminarse.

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
- **THEN** se rechaza indicando que está en 2 productos
