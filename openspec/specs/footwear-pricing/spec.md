# Precios de calzado

## Purpose
Definir la configuración y el cálculo de precios por características del modelo y su variante.

## Requirements

### Requirement: Precio base y ajustes
El producto SHALL admitir precio base, ajustes por rango de talla, capellada y suela, varios extras y un margen de ganancia. El ajuste de cada rango de talla SHALL ser un monto fijo, sin porcentaje de material. El precio base SHALL ser mayor que cero. El total de los extras SHALL mostrarse bajo «Extras u otros ajustes». Los montos y el margen SHALL escribirse con contadores que suman y restan.

#### Scenario: Configuración de una familia de precios
- **GIVEN** un producto con rangos y materiales seleccionados
- **WHEN** el administrador establece precio base, ajustes y extras
- **THEN** las opciones elegidas participan en las estimaciones y en el precio de cada variante creada

#### Scenario: Total de extras
- **WHEN** el administrador agrega los extras Plantilla 1,50 y Caja 2,00
- **THEN** bajo «Extras u otros ajustes» se lee «Total de extras» 3,50

#### Scenario: Porcentaje fuera de límites
- **WHEN** el administrador edita un rango de talla
- **THEN** solo escribe un ajuste fijo en dólares: el producto no guarda ni valida un porcentaje de material

#### Scenario: Suela pendiente
- **GIVEN** un producto sin suela elegida y abierta la pestaña «Rangos de talla»
- **WHEN** el administrador intenta guardar
- **THEN** se abre la pestaña «Suela», que indica «Falta»

### Requirement: Cálculo por configuración
El precio de una variante SHALL ser el precio base más el ajuste de su rango, su capellada, su suela y la suma de todos los extras, con el margen de ganancia aplicado al resultado y redondeo a la unidad menor de moneda.

#### Scenario: Variante con ajustes
- **GIVEN** un precio base de 1000 centavos, ajustes de 100, 200 y 300 centavos, extras por 100 centavos y margen del 10 %
- **WHEN** se calcula el precio de esa configuración
- **THEN** el precio resultante es 1870 centavos

#### Scenario: Rango con menos material
- **GIVEN** un precio base de 1000 centavos, capellada de 800 y suela de 300 centavos, sin extras, y dos rangos con ajustes de 200 y 500 centavos
- **WHEN** se calcula el costo en cada rango
- **THEN** los costos son 2300 y 2600 centavos: la capellada y la suela suman lo mismo en los dos rangos

#### Scenario: PVP con IVA del 15 %
- **GIVEN** un almacén con IVA del 15 % y precios con IVA, y una configuración de 2600 centavos de costo con margen del 25 %
- **WHEN** se crea la variante
- **THEN** su precio sin IVA es 3250 centavos y se guarda el PVP de 3738 centavos

### Requirement: Variaciones por material y talla
Un ajuste SHALL corresponder a una opción seleccionada en el producto; los extras SHALL sumarse una sola vez por configuración.

#### Scenario: Comparación de dos suelas
- **GIVEN** dos suelas con ajustes distintos y el mismo resto de características
- **WHEN** se consultan sus precios estimados
- **THEN** cada configuración refleja únicamente el ajuste de la suela que le corresponde

### Requirement: Vista general de estimaciones
La vista general SHALL ofrecer la tabla «Precios por configuración» con capellada o suela como columnas y los demás factores como dimensiones de cálculo; cada celda SHALL ser un campo con el PVP de esa configuración. Hacer clic en el encabezado de una columna de precios SHALL ordenar las filas por ese precio, de menor a mayor y, con otro clic, de mayor a menor, e indicar el orden.

#### Scenario: Cambio de columnas
- **GIVEN** un producto con varias capelladas y suelas
- **WHEN** el administrador alterna entre «Columnas: capellada» y «Columnas: suela»
- **THEN** la tabla reorganiza los precios estimados sin cambiar los importes de cada configuración

#### Scenario: Ordenar por precio
- **GIVEN** cuatro configuraciones en la columna «Sintético»
- **WHEN** el administrador hace clic en «Sintético» dos veces
- **THEN** las filas quedan primero de menor a mayor y luego de mayor a menor

### Requirement: Vista específica de estimaciones
La vista específica SHALL permitir consultar los precios por pestañas de rango de talla, capellada y suela, y SHALL mostrar para la combinación elegida el costo, el precio sin IVA, el IVA y el PVP.

#### Scenario: Consulta de una configuración
- **GIVEN** un producto con varias opciones seleccionadas
- **WHEN** el administrador elige un rango, una capellada y una suela
- **THEN** ve el costo, el precio sin IVA, el IVA y el PVP de esa combinación

### Requirement: Porcentaje del IVA
El dashboard SHALL mostrar en una página propia el porcentaje del IVA vigente, que es uno para todos los almacenes. Solo el superadministrador SHALL cambiarlo, con un valor de 0 a 100 y dos decimales como máximo. Al cambiarlo SHALL elegir si el PVP de las variantes existentes se recalcula con el precio sin IVA de cada una o se mantiene. Los pedidos ya hechos SHALL conservar su impuesto.

#### Scenario: Cambiar el IVA y recalcular
- **GIVEN** un IVA de 15 % y una variante con PVP de 46,00 USD
- **WHEN** el superadministrador lo cambia a 12 % con «Recalcular el PVP» y confirma
- **THEN** la variante pasa a 44,80 USD y la ficha de cada producto calcula con 12 %

#### Scenario: Cambiar el IVA y mantener el PVP
- **WHEN** el superadministrador lo cambia con «Mantener el PVP»
- **THEN** el PVP de cada variante sigue igual y cambia su precio sin IVA

#### Scenario: Almacén consulta el IVA
- **WHEN** un almacén abre la página
- **THEN** ve el porcentaje y quién lo cambia, sin controles, y el servidor rechaza un cambio suyo

#### Scenario: Porcentaje no válido
- **WHEN** el superadministrador escribe «12,345», un texto o el mismo porcentaje
- **THEN** la página explica qué corregir y no cambia nada

### Requirement: Precio manual por configuración
Un PVP escrito en una celda distinto de la sugerencia de la fórmula SHALL guardarse como precio manual de esa configuración, entre $0,01 y $10.000 y uno por configuración, y SHALL mostrarse como «Manual» junto a la sugerencia. Escribir la sugerencia o pulsar «Volver a la sugerencia» SHALL quitarlo. Las variantes nuevas SHALL tomar el precio manual de su configuración.

#### Scenario: Fijar un precio a mano
- **GIVEN** una configuración con sugerencia $26,32 y un IVA del 15 %
- **WHEN** el administrador escribe 29,00 y guarda el producto
- **THEN** la celda dice «Manual · sugerido $26,32» y una variante nueva de esa configuración vale $29,00

#### Scenario: Cambio del IVA con recálculo
- **GIVEN** un precio manual de $29,00 con IVA del 15 %
- **WHEN** el IVA pasa al 12 % y se recalculan los PVP
- **THEN** el precio manual pasa a $28,25, igual que el PVP de una variante con el mismo precio

### Requirement: Precios de variantes existentes
La ficha SHALL ofrecer revisar las variantes que ya existen: el servidor SHALL calcular con los datos guardados cuántas cambian de precio, cuántas ya lo tienen y cuántas no se pueden calcular, con ejemplos. Tras confirmar, SHALL poner a cada una el precio de la tabla en el canal activo. Con cambios sin guardar, la revisión SHALL quedar desactivada con una explicación.

#### Scenario: Aplicar a variantes
- **GIVEN** un producto con 48 variantes y un precio manual nuevo para una configuración con 6 de ellas
- **WHEN** el administrador revisa y pulsa «Aplicar a 6 variantes»
- **THEN** esas 6 variantes pasan al precio manual y las otras 42 no cambian
