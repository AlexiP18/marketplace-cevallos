## MODIFIED Requirements

### Requirement: Español principal y continuidad de idiomas
El storefront SHALL abrir por defecto en español y conservar las rutas y traducciones de inglés y alemán. Los formularios, errores y pasos de compra SHALL mantener claves equivalentes entre idiomas y formatos apropiados para la región. El registro de vendedores, sus validaciones, la tarjeta de solicitud registrada, los estados de carga y las etiquetas accesibles SHALL mostrarse en el idioma seleccionado, sin texto fijo en español o inglés.

#### Scenario: Cambio de idioma
- **WHEN** el comprador cambia entre español, inglés y alemán
- **THEN** conserva una ruta válida y ve los controles y mensajes del idioma seleccionado

#### Scenario: Registro de vendedor en otro idioma
- **WHEN** un visitante abre el registro de vendedores en inglés o alemán, avanza por sus pasos y envía datos inválidos
- **THEN** la página, los pasos, los mensajes de validación y el resultado de la solicitud aparecen en ese idioma, y la validación del RUC sigue las mismas reglas que en español
