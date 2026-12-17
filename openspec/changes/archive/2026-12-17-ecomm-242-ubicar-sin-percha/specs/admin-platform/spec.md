## MODIFIED Requirements

### Requirement: Mensajes de resultado flotantes
El resultado de una acción en el dashboard (guardado, error, aprobado, despachado) SHALL mostrarse como un mensaje flotante en la esquina superior derecha, con color según sea éxito o error, que SHALL cerrarse solo y poder cerrarse antes. Su texto SHALL tener un contraste de al menos 4,5:1 con su fondo, en modo claro y en oscuro. Los errores de carga de una página y las validaciones de un campo SHALL seguir en la página.

#### Scenario: Guardar la tabla de tallas
- **WHEN** el almacenista guarda la tabla de tallas
- **THEN** arriba a la derecha aparece «Tabla guardada. La tienda la muestra en unos minutos.» en verde y se cierra a los pocos segundos

#### Scenario: Error al guardar
- **WHEN** el servidor rechaza un cambio
- **THEN** el motivo aparece arriba a la derecha en rojo, durante más tiempo, sin quedar fijo debajo del formulario

#### Scenario: Contraste en modo claro
- **WHEN** aparece un mensaje de error en modo claro
- **THEN** su texto rojo oscuro sobre el fondo rosado supera 4,5:1
