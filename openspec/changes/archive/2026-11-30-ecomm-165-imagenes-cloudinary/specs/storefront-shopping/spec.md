## ADDED Requirements

### Requirement: Miniaturas sin imágenes rotas
Si la foto de un producto no carga, las miniaturas del checkout, el carrito, la confirmación y «Mis pedidos» SHALL mostrar un icono de calzado con el nombre del producto como texto accesible, en lugar de una imagen rota.

#### Scenario: Foto ausente en el CDN
- **GIVEN** un producto cuya foto responde 404 en el CDN
- **WHEN** el comprador abre el resumen del checkout
- **THEN** ve el icono de calzado en el lugar de la foto, con el mismo tamaño
