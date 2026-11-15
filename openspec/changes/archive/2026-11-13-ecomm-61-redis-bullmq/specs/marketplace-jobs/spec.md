## ADDED Requirements

### Requirement: Colas resistentes y sin credenciales
Las operaciones de la API que encolan o consultan trabajos SHALL fallar en un tiempo acotado cuando Redis no responde, sin esperar indefinidamente con transacciones abiertas; los Workers SHALL conservar su conexión bloqueante. Los datos de un trabajo SHALL excluir la petición HTTP, sus cabeceras y cookies. Un error al escribir un archivo generado SHALL fallar solo ese trabajo, sin detener el Worker.

#### Scenario: Redis no responde al reservar
- **WHEN** Redis deja de responder mientras la API prepara una reserva o confirma un pago
- **THEN** la operación termina con error en el tiempo límite configurado, la transacción se revierte y el reconciliador reprograma los trabajos desde PostgreSQL cuando Redis vuelve

#### Scenario: Trabajo de archivo encolado
- **WHEN** un usuario solicita etiquetas o un informe
- **THEN** el trabajo guardado en Redis no contiene la cabecera Authorization ni cookies

#### Scenario: Falla la escritura del PDF
- **WHEN** no se puede escribir el archivo de etiquetas
- **THEN** ese trabajo queda fallido, se borra el archivo parcial y el Worker sigue procesando otros trabajos
