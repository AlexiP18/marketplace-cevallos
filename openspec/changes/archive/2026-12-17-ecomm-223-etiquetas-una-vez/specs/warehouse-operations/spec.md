## MODIFIED Requirements

### Requirement: Estado Etiquetado
Una orden SHALL estar «Por etiquetar» mientras algún par sin percha no tenga su etiqueta impresa, con cuántos faltan, y «Etiquetado» cuando todos la tienen. Una etiqueta cuenta como impresa cuando se descarga o se imprime su PDF, no al abrir la vista previa. «Generar etiquetas» SHALL llevar solo las cajas que faltan.

#### Scenario: Etiquetas generadas
- **GIVEN** una orden «Por etiquetar» con 4 pares
- **WHEN** el almacenista descarga el PDF de sus etiquetas y vuelve a la orden
- **THEN** la orden dice «Etiquetado» y ofrece ubicarla, sin «Reimprimir»

#### Scenario: Orden unificada a medio etiquetar
- **GIVEN** una orden etiquetada de 4 pares y otra por etiquetar de 5
- **WHEN** el almacenista las unifica y pulsa «Generar etiquetas»
- **THEN** la orden nueva dice «Por etiquetar: faltan 5 de 9» y Etiquetas recibe esos 5 pares

### Requirement: Reimpresión desde los ingresos
«Ingresos con QR» SHALL listar las órdenes de la más reciente a la más antigua y SHALL poder mostrar las anteriores hasta la primera. Cada orden SHALL ofrecer imprimir las cajas cuya etiqueta nunca se imprimió. «Reimprimir» SHALL aparecer solo al Administrador.

#### Scenario: Etiqueta de una orden antigua
- **GIVEN** un almacén con más de 30 órdenes
- **WHEN** el Administrador pulsa «Mostrar órdenes anteriores»
- **THEN** ve las siguientes y puede reimprimir sus etiquetas

#### Scenario: Bodeguero con una orden impresa
- **WHEN** el bodeguero revisa una orden con todas sus etiquetas impresas
- **THEN** ve «Impresas» y ningún enlace para imprimir
