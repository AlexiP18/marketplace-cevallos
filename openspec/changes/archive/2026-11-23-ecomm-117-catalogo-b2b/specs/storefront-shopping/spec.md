## MODIFIED Requirements

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C. Mayorista B2B SHALL estar disponible solo con un RUC válido registrado y SHALL mostrar el catálogo técnico y curvas de 6/12 pares para cotizar por WhatsApp. MUST NOT mostrar precios ni agregar curvas al carrito, y SHALL avisar que los precios se negocian con cada taller. El selector SHALL cambiar la vista conservando idioma, carrito y parámetros de URL sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b y un RUC registrado obtiene la vista mayorista técnica

#### Scenario: Sin RUC registrado
- **GIVEN** un visitante sin sesión o un cliente con solo su cédula registrada
- **WHEN** abre el inicio o una dirección con modo=b2b
- **THEN** no ve el selector de Mayorista B2B, y con modo=b2b ve el inicio al detal con un aviso para iniciar sesión o registrar su RUC

#### Scenario: Buscar en Mayorista B2B
- **GIVEN** el catálogo mayorista en pantalla
- **WHEN** el comprador busca «bota» en el buscador del encabezado, que muestra el distintivo B2B
- **THEN** sigue en el catálogo mayorista con los modelos que coinciden y los filtros que tenía

#### Scenario: Cotizar una curva
- **GIVEN** el modo Mayorista B2B, un cliente con sesión y RUC válido, y una curva de 6 pares armada
- **WHEN** el comprador pulsa «Cotizar curva por WhatsApp»
- **THEN** se abre WhatsApp con el taller y un mensaje con la imagen, las tallas con sus pares y el total de pares, sin precios, y no se agrega nada al carrito

#### Scenario: Sin precios en Mayorista B2B
- **WHEN** el comprador abre el catálogo mayorista
- **THEN** ve el aviso de que los precios se negocian con cada taller, cada tarjeta dice «Precio mayorista: se negocia con el taller» y no aparece ningún importe

#### Scenario: Compra mayorista por la API
- **WHEN** un cliente llama a `addWholesaleItemsToOrder`
- **THEN** el servidor la rechaza indicando que las compras al por mayor se cotizan por WhatsApp y que se compra en «Compra al detal»

### Requirement: Tallas de selección múltiple
En «Características del calzado» y en los filtros de Mayorista B2B, la talla SHALL elegirse con bloques de números ordenados de menor a mayor, y SHALL poder marcarse más de uno. Cada bloque marcado SHALL distinguirse a simple vista y quedar anunciado como presionado.

#### Scenario: Marcar y desmarcar tallas
- **WHEN** el comprador marca 38 y 40 y luego desmarca 38
- **THEN** primero ve el calzado con talla 38 o 40 y después solo el de talla 40, sin perder los demás filtros

## ADDED Requirements

### Requirement: Catálogo al detal con encabezado, taller y filtros
El catálogo al detal SHALL tener un encabezado destacado con los modelos, los talleres y accesos a las categorías. Cada tarjeta SHALL mostrar su taller. Los filtros SHALL permitir varias suelas a la vez y un taller, y en escritorio SHALL desplazarse por su cuenta. La ficha SHALL mostrar las tallas de menor a mayor, y Mayorista B2B SHALL ofrecer el filtro de color.

#### Scenario: Suelas y taller
- **WHEN** el comprador marca las suelas caucho y TR y elige el taller Wonderland
- **THEN** ve solo los modelos de Wonderland con una de esas suelas, y cada tarjeta indica «Wonderland»

#### Scenario: Tallas en la ficha
- **GIVEN** un modelo con tallas 43, 42, 41, 40 y 39 creadas en ese orden
- **WHEN** el comprador abre su ficha
- **THEN** ve las tallas 39, 40, 41, 42 y 43
