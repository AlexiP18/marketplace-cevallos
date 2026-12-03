## MODIFIED Requirements

### Requirement: Clasificación de calzado
El producto SHALL permitir elegir género, tipo y estilo; el tipo SHALL ofrecer Adulto, Teen, Niño e Infantil. Estos campos SHALL estar en el bloque «Clasificación» de la columna derecha de la ficha.

#### Scenario: Edición de la clasificación
- **GIVEN** un producto abierto en el administrador
- **WHEN** el administrador elige género, tipo y estilo en el bloque «Clasificación»
- **THEN** la ficha conserva esas elecciones para el producto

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

## ADDED Requirements

### Requirement: Ficha del producto por bloques
La ficha del producto SHALL mostrar Nombre, Slug y Código en una fila alineada, y «Combinaciones de color» y «Precios» como bloques propios con los mismos márgenes que los demás. Un producto nuevo SHALL empezar habilitado. Ningún modal del dashboard SHALL ser más alto que la pantalla. Al guardar el producto, los bloques de variantes SHALL usar sus datos nuevos sin recargar la página.

#### Scenario: Color nuevo y variantes
- **GIVEN** un producto sin variantes con el color Negro
- **WHEN** el administrador agrega «Color 2» Rojo y pulsa «Actualizar»
- **THEN** «Variantes de producto» ofrece Negro y Rojo

#### Scenario: Insertar imagen en una pantalla baja
- **WHEN** el administrador abre «Insertar imagen» en la descripción con una ventana de 560 px de alto
- **THEN** el modal cabe en la pantalla, se puede cerrar y su contenido se desplaza por dentro
