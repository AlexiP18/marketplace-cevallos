## MODIFIED Requirements

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C. El modo Mayorista B2B SHALL mostrar el catálogo técnico y curvas de 6/12 pares solo para cotizar por WhatsApp con el taller. MUST NOT mostrar precios ni agregar curvas al carrito. SHALL avisar que los precios se negocian con cada taller por contacto directo. El selector SHALL cambiar la vista conservando idioma, carrito y parámetros compatibles de URL sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b obtiene la vista mayorista técnica

#### Scenario: Cotizar una curva
- **GIVEN** el modo Mayorista B2B, un cliente con sesión y cédula o RUC válida, y una curva de 6 pares armada
- **WHEN** el comprador pulsa «Cotizar curva por WhatsApp»
- **THEN** se abre WhatsApp con el taller y un mensaje con la imagen, las tallas con sus pares y el total de pares, sin precios, y no se agrega nada al carrito

#### Scenario: Sin precios en Mayorista B2B
- **WHEN** el comprador abre el catálogo mayorista
- **THEN** ve el aviso de que los precios se negocian con cada taller, cada tarjeta dice «Precio mayorista: se negocia con el taller» y no aparece ningún importe

#### Scenario: Compra mayorista por la API
- **WHEN** un cliente llama a `addWholesaleItemsToOrder`
- **THEN** el servidor la rechaza indicando que las compras al por mayor se cotizan por WhatsApp y que se compra en «Compra al detal»

## ADDED Requirements

### Requirement: Cédula o RUC para cotizar al por mayor
En Mayorista B2B, la tienda SHALL mostrar el enlace al WhatsApp del taller para cotizar solo a clientes con sesión y una cédula o RUC válida en su cuenta. Sin sesión SHALL pedir el ingreso; sin identificación SHALL pedirla en la misma tarjeta, guardarla en la cuenta (validada por el servidor) y luego mostrar el enlace. El mensaje de cotización MUST NOT incluir precios.

#### Scenario: Cotizar sin cédula
- **GIVEN** un cliente con sesión y sin cédula ni RUC
- **WHEN** pulsa «Cotizar curva por WhatsApp»
- **THEN** la tarjeta le pide la cédula o el RUC y, al guardar una válida, muestra el enlace a WhatsApp con la curva sin precios

#### Scenario: Cotizar sin sesión
- **WHEN** alguien sin sesión pulsa el botón de cotizar
- **THEN** se le pide ingresar y no se muestra el número del taller
