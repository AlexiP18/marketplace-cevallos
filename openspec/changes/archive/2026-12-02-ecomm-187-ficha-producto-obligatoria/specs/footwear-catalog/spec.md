## MODIFIED Requirements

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

### Requirement: Ficha del producto por bloques
La ficha del producto SHALL mostrar Nombre, Slug y Código en una fila alineada, y «Combinaciones de color» y «Precios» como bloques propios. A la derecha SHALL mostrar «Peso por par con caja», «Clasificación» y «Fotos», sin «Valores de faceta». Un producto nuevo SHALL empezar habilitado. Ningún modal del dashboard SHALL ser más alto que la pantalla. Al guardar el producto, los bloques de variantes SHALL usar sus datos nuevos sin recargar la página.

#### Scenario: Color nuevo y variantes
- **GIVEN** un producto con variantes y el color Negro
- **WHEN** el administrador agrega «Color 2» Rojo y pulsa «Actualizar»
- **THEN** «Gestionar variantes» ofrece Negro y Rojo

#### Scenario: Insertar imagen en una pantalla baja
- **WHEN** el administrador abre «Insertar imagen» en la descripción con una ventana de 560 px de alto
- **THEN** el modal cabe en la pantalla, se puede cerrar y su contenido se desplaza por dentro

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

## ADDED Requirements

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
Un producto SHALL tener como máximo 4 fotos. El bloque «Fotos» SHALL permitir elegir la principal, cambiar el orden y quitar fotos, y SHALL NOT agregar más de las que caben. El servidor SHALL rechazar un producto con más de 4 fotos.

#### Scenario: Elegir seis fotos
- **GIVEN** un producto con 2 fotos
- **WHEN** el administrador elige 4 fotos más
- **THEN** se agregan 2 y se indica que solo caben 4
