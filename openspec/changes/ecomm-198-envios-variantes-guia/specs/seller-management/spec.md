## ADDED Requirements

### Requirement: Celular repetido señalado en el registro
Si el servidor rechaza el registro porque un celular ya es de otro taller, el formulario SHALL abrir el paso del celular repetido y SHALL señalar ese campo. El número SHALL compararse por sus últimos nueve dígitos con el celular del negocio, el WhatsApp, el tributario y el del administrador, aunque el mensaje lo escriba con espacios.

#### Scenario: Celular tributario de otro taller
- **GIVEN** el celular tributario 097 465 4654 ya es de otro taller
- **WHEN** la persona pulsa «Completar registro de almacenista»
- **THEN** se abre el paso 2 con el foco en el celular tributario y su mensaje de error

### Requirement: Progreso de la guía de inicio
El dueño de un taller SHALL ver en la barra superior del dashboard el botón «Guía de inicio · N de 8» con los pasos hechos. Cada paso SHALL marcarse según los datos del almacén. El botón SHALL desaparecer cuando los pasos obligatorios estén hechos; el paso del equipo es opcional. La guía SHALL seguir disponible desde «Recorridos». El paso «Prepara tu catálogo» SHALL explicar el bloque «Peso» del producto.

#### Scenario: Primer producto
- **GIVEN** un taller sin variantes y con 3 pasos hechos
- **WHEN** el dueño crea su primera variante y cambia de página
- **THEN** el botón muestra «Guía de inicio · 4 de 8» y la guía marca el paso como hecho

#### Scenario: Usuario del almacén
- **WHEN** un bodeguero entra al dashboard del taller
- **THEN** no ve el botón de la guía

### Requirement: Interruptores en los datos y la página del almacén
Las modalidades de cobro, las billeteras digitales y la cuenta secundaria de Mi almacén SHALL usar interruptores con su texto. En Página en la tienda, sábado, domingo y feriados SHALL abrirse con un interruptor que indique «Abierto» o «Cerrado». La página SHALL permitir cambiar el logo del negocio, SHALL mostrar Guardar página, Restablecer valores y Ver mi página debajo de la vista previa, y MUST NOT ofrecer el enlace al catálogo mayorista.

#### Scenario: Cambiar el logo
- **WHEN** el almacenista elige otro logo en Página en la tienda y guarda
- **THEN** la vista previa y Mi almacén muestran el logo nuevo
