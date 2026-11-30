## ADDED Requirements

### Requirement: Correo de bloqueo por strikes
Cuando un taller quede bloqueado por 3 strikes, su correo de administración SHALL recibir el aviso «Bloqueamos el acceso de {taller} por 3 strikes» con los strikes como motivo y la indicación de acercarse al GAD Cevallos.

#### Scenario: Tercer strike
- **WHEN** el GAD Cevallos registra el tercer strike de un taller
- **THEN** su correo de administración recibe el aviso de bloqueo con los tres strikes
