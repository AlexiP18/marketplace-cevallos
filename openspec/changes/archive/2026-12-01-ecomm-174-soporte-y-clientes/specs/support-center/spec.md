## ADDED Requirements

### Requirement: Contactos de soporte con máscara y horario de una lista
Teléfono y WhatsApp de soporte SHALL tener máscara con máximo de dígitos: 10 para un celular y 9 para un fijo; el WhatsApp SHALL ser un celular. El horario SHALL elegirse con el día de inicio, el de fin y las horas de apertura y cierre, y el servidor SHALL rechazar otro texto.

#### Scenario: Horario de lunes a viernes
- **WHEN** el superadministrador elige lunes, viernes, 08:00 y 17:00
- **THEN** la tienda muestra «Lunes a viernes, 08:00 a 17:00»
