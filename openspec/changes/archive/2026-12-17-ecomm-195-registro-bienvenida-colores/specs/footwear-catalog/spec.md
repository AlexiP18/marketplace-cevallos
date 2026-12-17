## MODIFIED Requirements

### Requirement: Combinaciones de color del producto
El producto SHALL permitir hasta 20 combinaciones de uno a tres colores; cada combinación requiere nombre y código del color primario, y los colores adicionales requieren nombre y código. Cada color SHALL elegirse con un selector con búsqueda sobre la paleta del taller, que copia su nombre y su tono; un color que el producto ya tiene fuera de la paleta SHALL seguir disponible. Cada combinación SHALL admitir un nombre opcional de hasta 40 caracteres. El bloque «Combinaciones de color» SHALL mostrar una pestaña por combinación, con su nombre o «Color 1», «Color 2», …, y marcar la que tenga incompleto el color primario. Las pestañas SHALL ocupar su propia fila y no tapar «Agregar color». El servidor SHALL rechazar más de 20 combinaciones.

#### Scenario: Combinación de tres colores
- **GIVEN** una combinación con color primario y secundario completos
- **WHEN** el administrador añade un color terciario de la paleta
- **THEN** la combinación queda disponible para variantes de ese producto

#### Scenario: Combinación incompleta
- **GIVEN** una combinación sin código primario o con un color adicional incompleto
- **WHEN** el administrador intenta guardar el producto
- **THEN** se rechaza la combinación y se indica qué dato falta

#### Scenario: Agregar un color
- **WHEN** el administrador pulsa «Agregar color»
- **THEN** aparece la pestaña «Color N» seleccionada, vacía

#### Scenario: Combinación con nombre
- **WHEN** el administrador escribe «Clásico» como nombre de la combinación 2
- **THEN** la pestaña se llama «Clásico» y al crear una variante la combinación se lee «Clásico (Negro / Blanco)»

#### Scenario: Tope de combinaciones
- **GIVEN** un producto con 20 combinaciones
- **WHEN** el administrador mira el bloque
- **THEN** «Agregar color» no agrega más y se lee «20 de 20 combinaciones. Llegaste al máximo.»

### Requirement: Ficha del producto por bloques
La ficha del producto SHALL mostrar Nombre, Slug y Código en una fila alineada, y «Combinaciones de color» y «Precios» como bloques propios. «Precios» SHALL ocupar el ancho completo al final de la ficha, debajo de la columna principal y de la lateral. A la derecha SHALL mostrar «Peso por par con caja», «Clasificación» y «Fotos», sin «Valores de faceta». Un producto nuevo SHALL empezar habilitado. Ningún modal del dashboard SHALL ser más alto que la pantalla; el modal «Insertar imagen» de la descripción y los de valores del taller SHALL mantener fijos su título y sus botones, y desplazar solo su contenido. Al guardar el producto, los bloques de variantes SHALL usar sus datos nuevos sin recargar la página.

#### Scenario: Color nuevo y variantes
- **GIVEN** un producto con variantes y el color Negro
- **WHEN** el administrador agrega «Color 2» Rojo y pulsa «Actualizar»
- **THEN** «Gestionar variantes» ofrece Negro y Rojo

#### Scenario: Insertar imagen en una pantalla baja
- **WHEN** el administrador abre «Insertar imagen» en la descripción con una ventana de 560 px de alto
- **THEN** el modal cabe en la pantalla, el título y «Insertar» quedan a la vista y su contenido se desplaza por dentro

#### Scenario: Muchos valores del taller
- **GIVEN** un taller con 30 capelladas
- **WHEN** el administrador abre «Administrar» capelladas
- **THEN** el título y «Cerrar» quedan a la vista y solo la lista se desplaza

## ADDED Requirements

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
