## ADDED Requirements

### Requirement: Aviso de sesión para cotizar
En Mayorista B2B, el aviso que pide iniciar sesión SHALL hablar de cotizar al por mayor y de la cédula o el RUC, no de comprar. La compra al detal SHALL conservar el aviso para comprar.

#### Scenario: Cotizar sin sesión
- **WHEN** un visitante sin sesión pulsa «Consultar por WhatsApp» en el catálogo mayorista
- **THEN** ve «Inicia sesión para cotizar» con las opciones de registrarse o iniciar sesión
