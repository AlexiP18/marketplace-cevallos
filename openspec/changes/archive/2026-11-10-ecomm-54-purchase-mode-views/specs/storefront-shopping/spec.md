## ADDED Requirements

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C con hero, categorías, productos y talleres. El modo Mayorista B2B SHALL mostrar el catálogo técnico y curvas de 6/12 pares. El selector SHALL cambiar la vista completa conservando idioma, carrito y parámetros compatibles de URL mediante navegación sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b obtiene la vista mayorista técnica
