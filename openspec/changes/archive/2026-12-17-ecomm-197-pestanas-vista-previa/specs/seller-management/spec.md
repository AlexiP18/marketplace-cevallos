## ADDED Requirements

### Requirement: Errores del registro al corregir un campo
En el registro de talleres, al salir de un campo que muestra un error, el formulario SHALL volver a validarlo y SHALL quitar el mensaje si el valor ya es válido. Un campo sin error MUST NOT mostrar errores nuevos al salir de él. Un valor que el servidor rechazó SHALL conservar su error hasta que se cambie.

#### Scenario: Campo corregido
- **GIVEN** «Nombre comercial» muestra «es obligatorio» después de pulsar «Siguiente»
- **WHEN** la persona escribe un nombre y sale del campo
- **THEN** el mensaje desaparece

#### Scenario: Valor rechazado por el servidor
- **GIVEN** el servidor rechazó la calificación JNDA porque es de otro taller
- **WHEN** la persona sale del campo sin cambiar el valor
- **THEN** el error se mantiene

### Requirement: Datos del almacén y del vendedor en pestañas
El formulario de datos del almacén (Mi almacén y la edición del superadministrador) SHALL agrupar sus secciones en pestañas: Negocio, Tributación, Administrador (solo si se puede editar) y Cobros. Al guardar, SHALL enviar los campos de todas las pestañas y, si un campo es inválido, SHALL abrir su pestaña y señalarlo. El detalle del vendedor SHALL mostrar su información en pestañas: Negocio, Tributación, Administrador, Pagos y cuentas, Aceptaciones y Sistema.

#### Scenario: Campo obligatorio en otra pestaña
- **GIVEN** el almacenista está en la pestaña Negocio y el número de la cuenta principal está vacío
- **WHEN** pulsa «Guardar cambios»
- **THEN** se abre la pestaña Cobros con el campo señalado y no se guarda

#### Scenario: Guardar desde una pestaña
- **WHEN** el almacenista cambia el celular del negocio en Negocio y guarda
- **THEN** se guardan también los datos de las otras pestañas sin cambios

#### Scenario: Detalle del vendedor
- **WHEN** el superadministrador abre el detalle de un vendedor
- **THEN** ve la pestaña Negocio y puede pasar a las demás

### Requirement: Vista previa de la página del taller mientras se edita
En «Página en la tienda», en pantallas anchas, la vista previa SHALL seguir el desplazamiento vertical del formulario y SHALL mostrar el horario de atención. Las opciones de «Mostrar en la página» SHALL ser interruptores con un icono y un texto que indique si el dato está visible u oculto.

#### Scenario: Editar abajo del formulario
- **GIVEN** una pantalla de 1280 px de ancho
- **WHEN** el almacenista se desplaza hasta «Mostrar en la página» y apaga «Teléfono»
- **THEN** la vista previa sigue a la vista y deja de mostrar «Llamar»

#### Scenario: Horario
- **WHEN** el almacenista configura lunes a viernes de 08:00 a 17:00
- **THEN** la vista previa muestra «Lunes a viernes: 08:00 a 17:00», y el formulario no repite el resultado en otro bloque
