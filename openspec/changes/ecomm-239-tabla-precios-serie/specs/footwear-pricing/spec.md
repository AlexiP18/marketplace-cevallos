## MODIFIED Requirements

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

## ADDED Requirements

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
