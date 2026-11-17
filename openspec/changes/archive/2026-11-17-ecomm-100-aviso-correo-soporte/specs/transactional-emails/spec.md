## MODIFIED Requirements

### Requirement: Correos del registro y del estado de talleres
El registro de un taller pendiente de aprobación SHALL enviar al correo de administración del taller la confirmación de la solicitud y, si hay correo de soporte técnico en Ayuda y soporte, un aviso a ese correo con los datos y el enlace a la solicitud. Aprobar o reactivar, rechazar y suspender un taller SHALL enviarle un correo con el nuevo estado y, al rechazar o suspender, el motivo.

#### Scenario: Solicitud nueva
- **GIVEN** el correo de soporte técnico configurado en Ayuda y soporte
- **WHEN** un taller completa el registro en la tienda
- **THEN** el taller recibe «Recibimos la solicitud de …» y el correo de soporte recibe «Nueva solicitud de taller: …» con el botón «Revisar la solicitud»

#### Scenario: Rechazo con motivo
- **WHEN** el superadministrador rechaza la solicitud indicando «El RUC no coincide con el nombre comercial»
- **THEN** el taller recibe «Tu solicitud de … no fue aprobada» con ese motivo

#### Scenario: Sin correo de administrador
- **GIVEN** el correo de soporte técnico vacío
- **WHEN** un taller se registra
- **THEN** el taller recibe su confirmación, no se envía aviso al administrador y no se registra ningún error
