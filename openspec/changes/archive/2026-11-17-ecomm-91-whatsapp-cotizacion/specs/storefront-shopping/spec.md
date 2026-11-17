## MODIFIED Requirements

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C con hero, categorías, productos y talleres. El modo Mayorista B2B SHALL mostrar el catálogo técnico y SHALL permitir armar curvas de 6/12 pares solo para cotizarlas por WhatsApp con el taller. MUST NOT agregar curvas al carrito ni iniciar compras. El selector SHALL cambiar la vista completa conservando idioma, carrito y parámetros compatibles de URL mediante navegación sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b obtiene la vista mayorista técnica

#### Scenario: Cotizar una curva
- **GIVEN** el modo Mayorista B2B y una curva de 6 pares armada
- **WHEN** el comprador pulsa «Cotizar curva por WhatsApp»
- **THEN** se abre WhatsApp con el taller y un mensaje con la imagen, las tallas con sus pares y el total, y no se agrega nada al carrito

#### Scenario: Compra mayorista por la API
- **WHEN** un cliente llama a `addWholesaleItemsToOrder`
- **THEN** el servidor la rechaza indicando que las compras al por mayor se cotizan por WhatsApp y que se compra en «Compra al detal»

## ADDED Requirements

### Requirement: Consulta por WhatsApp en la ficha del producto
La ficha del producto SHALL ofrecer «Consultar por WhatsApp» al taller dueño del producto, con el mismo contacto y las mismas reglas que las tarjetas del listado. Si el taller oculta su WhatsApp o no tiene un celular válido, MUST NOT mostrarse.

#### Scenario: Pedir información desde la ficha
- **GIVEN** un producto de Wonderland, que muestra su WhatsApp
- **WHEN** el comprador abre la ficha
- **THEN** ve «¿Dudas sobre este modelo? Pregunta a Wonderland» con el botón, que abre WhatsApp con el nombre y el enlace del producto

## REMOVED Requirements

### Requirement: Identificación para comprar al por mayor
**Reason**: Mayorista B2B ya no compra en la tienda; solo cotiza por WhatsApp (ECOMM-91).
**Migration**: La cédula o el RUC siguen siendo opcionales en la cuenta. Las curvas se cotizan con «Cotizar curva por WhatsApp» y las compras se hacen en «Compra al detal».
