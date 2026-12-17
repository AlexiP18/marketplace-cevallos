## ADDED Requirements

### Requirement: Variantes del ingreso en Generar etiquetas
Al llegar desde un ingreso de Bodega, «Generar etiquetas» SHALL mostrar solo las variantes y tallas de ese ingreso. Sin un ingreso elegido, SHALL mostrar solo las variantes con cajas en Bodega. Elegir otro producto SHALL dejar el ingreso.

#### Scenario: Ingreso recién registrado
- **GIVEN** un ingreso de las tallas 24, 25 y 26 de una combinación, en un producto con 27 combinaciones
- **WHEN** el almacenista pasa a las etiquetas de ese ingreso
- **THEN** la tabla tiene una fila con las tallas 24, 25 y 26

### Requirement: Variables de la plantilla elegida
El bloque de la plantilla elegida SHALL detallar, junto a su dibujo, las variables que usa agrupadas por tipo, cada una con el dato del ejemplo, y sus textos fijos e imágenes.

#### Scenario: Plantilla con talla y código de barras
- **WHEN** el almacenista elige una plantilla con las variables Talla y Código de barras
- **THEN** ve «Talla» con el número del ejemplo y «Código de barras» como propio de cada caja
