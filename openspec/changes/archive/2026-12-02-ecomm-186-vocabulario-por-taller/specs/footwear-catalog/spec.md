## MODIFIED Requirements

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

## ADDED Requirements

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
