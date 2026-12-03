## MODIFIED Requirements

### Requirement: Cuenta bancaria única entre talleres
Una cuenta bancaria (institución y número, sin separadores ni ceros a la izquierda) SHALL pertenecer a un solo taller. El registro y la edición del perfil SHALL rechazar una cuenta de otro taller que no esté rechazado, y el formulario SHALL marcar el campo con ese error. La Shop API no SHALL ofrecer una consulta pública para saber si una cuenta ya es de un taller.

#### Scenario: Cuenta de otro taller
- **GIVEN** Wonderland registró una cuenta del Banco de la Producción
- **WHEN** otro solicitante envía el registro con la misma cuenta escrita con ceros a la izquierda
- **THEN** el número de cuenta muestra «Esta cuenta ya está registrada para otro taller» y no se crea nada

### Requirement: Calificación artesanal JNDA única
El N.° de calificación artesanal JNDA, opcional, SHALL pertenecer a un solo taller, comparado sin mayúsculas, espacios ni separadores. El registro y la edición del perfil SHALL rechazar la calificación de otro taller que no esté rechazado, y el formulario SHALL volver al paso 2 con el campo marcado. La Shop API no SHALL ofrecer una consulta pública para saber si una calificación ya es de un taller.

#### Scenario: Calificación de otro taller
- **GIVEN** un taller activo con la calificación «JNDA-0123 45»
- **WHEN** otro solicitante envía el registro con «jnda012345»
- **THEN** el formulario vuelve al paso 2, el campo muestra que la calificación ya está registrada y no se crea nada
