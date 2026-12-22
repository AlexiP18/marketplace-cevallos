## ADDED Requirements

### Requirement: Aviso de strike al taller
Cuando el GAD Cevallos registre un strike a un taller, un modal SHALL avisarlo a todo su personal en el dashboard, sin recargar y una sola vez por persona en ese navegador. SHALL mostrar el motivo, el pedido si lo hay, la descripción y cuántos strikes vigentes tiene. El enlace a Reputación SHALL aparecer solo a quien administra el taller. Un taller no SHALL ver los strikes de otro por esta vía.

#### Scenario: Dashboard abierto
- **GIVEN** una persona de bodega con el dashboard de su taller abierto
- **WHEN** el GAD Cevallos le registra un strike al taller
- **THEN** en menos de 30 segundos ve el modal con el motivo y «1 de 3 strikes vigentes»

#### Scenario: Dashboard cerrado
- **GIVEN** un strike registrado mientras el taller tenía el dashboard cerrado
- **WHEN** quien administra el taller entra ese mismo día
- **THEN** ve el modal con «Ver en Reputación»
