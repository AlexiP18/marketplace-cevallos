## MODIFIED Requirements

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

## ADDED Requirements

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
