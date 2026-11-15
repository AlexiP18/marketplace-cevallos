## MODIFIED Requirements

### Requirement: Variables de calzado
La etiqueta SHALL admitir producto, código, SKU, talla, color, capellada, suela, precio, foto, logo del negocio, código de barras y QR de alistamiento como contenido variable.

#### Scenario: Vista con datos de variante
- **GIVEN** un producto con variantes y una plantilla que usa código, talla y foto
- **WHEN** el administrador selecciona ese producto en «Generar etiquetas»
- **THEN** el lienzo sustituye esos campos por datos de una de sus variantes como ejemplo

#### Scenario: Logo del negocio en la etiqueta
- **GIVEN** un producto asociado al canal de un vendedor con logo y una plantilla con la variable «Logo de negocio»
- **WHEN** se selecciona el producto o se genera el PDF
- **THEN** el área muestra el logo del vendedor con el tamaño, alineación y orientación configurados

#### Scenario: Selección de negocio desde el canal general
- **GIVEN** un superadministrador y un producto sin vendedor asociado o vinculado a varios vendedores
- **WHEN** elige el negocio para la etiqueta
- **THEN** se utiliza su logo en la vista previa y en el PDF, sin cambiar la asociación del producto

#### Scenario: Logo no disponible o negocio ambiguo
- **GIVEN** una plantilla que incluye el logo y un producto sin logo o sin negocio elegido
- **WHEN** se intenta abrir la vista previa del PDF
- **THEN** se informa la causa y se evita generar etiquetas con el logo equivocado o ausente

#### Scenario: Talla y materiales en el PDF
- **GIVEN** una plantilla con talla, capellada y suela
- **WHEN** se genera el PDF de etiquetas
- **THEN** cada etiqueta muestra la talla, la capellada y la suela de su variante en el idioma de la petición
