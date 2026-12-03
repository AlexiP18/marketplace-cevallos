## ADDED Requirements

### Requirement: Horario de atención por días
El almacén SHALL configurar su horario con un día de inicio y uno final con sus horas de apertura y cierre, y aparte el sábado y el domingo cuando quedan fuera del rango, y los feriados, cada uno abierto con horas o cerrado. El servidor SHALL validarlo y SHALL publicar en la tienda una línea por grupo de días. Un horario en texto libre anterior SHALL conservarse hasta que se reemplace.

#### Scenario: Lunes a viernes y sábado
- **WHEN** el almacén elige lunes a viernes de 08:00 a 17:00, sábado de 09:00 a 13:00, domingo y feriados cerrados
- **THEN** la tienda muestra «Lunes a viernes: 08:00 a 17:00», «Sábado: 09:00 a 13:00», «Domingo: cerrado» y «Feriados: cerrado»

#### Scenario: Cierre antes de la apertura
- **WHEN** el almacén guarda un horario que cierra antes de abrir
- **THEN** se rechaza sin guardar cambios

### Requirement: Tabla de tallas por rangos
El dashboard SHALL mostrar la tabla de tallas en bloques Pequeño (20–26), Mediano (27–36) y Grande (37–45), en dos columnas. Las medidas SHALL verse como texto y editarse solo tras pulsar «Editar» en su bloque, donde SHALL poder agregarse tallas con su medida. Un número escrito en un bloque que no le corresponde SHALL rechazarse.

#### Scenario: Agregar una talla
- **WHEN** el almacén pulsa «Editar» en Grande, agrega el 46 con 29 cm y guarda
- **THEN** la tabla guarda el 46 y el bloque vuelve a mostrarse como texto
