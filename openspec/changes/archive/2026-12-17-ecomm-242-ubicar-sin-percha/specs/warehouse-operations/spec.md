## ADDED Requirements

### Requirement: Ubicar solo con una percha activa
Recepción y perchas SHALL NOT abrir el modal de ubicar mientras el almacén no tenga una percha activa, ni desde «Ubicar cajas escaneando», ni desde «Ubicar en perchas», ni desde un enlace guardado. SHALL explicar que hace falta una percha activa. Quien puede crear perchas SHALL llegar al formulario de la primera percha; quien no puede SHALL leer que debe pedirla a un administrador del almacén. El ingreso del taller SHALL seguir dejando los pares en recepción.

#### Scenario: Almacén sin perchas
- **GIVEN** un administrador de un almacén sin perchas
- **WHEN** pulsa «Ubicar cajas escaneando»
- **THEN** el modal no se abre, un mensaje explica que falta una percha activa y el foco queda en el formulario «Crea tu primera percha»

#### Scenario: Bodeguero sin permiso para crear perchas
- **GIVEN** un bodeguero de un almacén con todas sus perchas inactivas
- **WHEN** pulsa «Ubicar cajas escaneando»
- **THEN** el modal no se abre y el mensaje le pide solicitar una percha a un administrador del almacén

#### Scenario: Enlace guardado al modal de ubicar
- **WHEN** alguien abre `?pestana=ubicar` en un almacén sin perchas activas
- **THEN** ve «Perchas y ubicaciones» sin el modal y el aviso de que falta una percha activa

#### Scenario: Primera percha creada
- **GIVEN** un almacén sin perchas activas
- **WHEN** el administrador guarda su primera percha y pulsa «Ubicar cajas escaneando»
- **THEN** el aviso desaparece y se abre el modal de ubicar
