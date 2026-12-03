## ADDED Requirements

### Requirement: Revisión de solicitudes de talleres
El listado de vendedores del superadministrador SHALL mostrar primero las solicitudes pendientes de revisión y después el orden elegido o las más recientes. Rechazar o suspender un taller SHALL pedir el motivo en un modal, con 10 a 1000 caracteres, y el servidor SHALL rechazar la operación sin motivo.

#### Scenario: Solicitud nueva
- **GIVEN** talleres activos y una solicitud recién registrada
- **WHEN** el superadministrador abre Vendedores
- **THEN** la solicitud pendiente aparece en la primera fila

#### Scenario: Rechazo con motivo
- **WHEN** el superadministrador pulsa «Rechazar» e intenta confirmar sin escribir el motivo
- **THEN** el modal pide el motivo y el taller sigue pendiente

### Requirement: Redes sociales en la ficha del vendedor
La ficha del vendedor SHALL mostrar las redes sociales y enlaces en un bloque propio, uno por fila, recortados para que no se desborden y abiertos en una pestaña nueva.

#### Scenario: Enlace largo
- **WHEN** un taller tiene un enlace de Google Maps de 200 caracteres
- **THEN** la ficha lo muestra recortado en su fila, sin cubrir otros datos
