## ADDED Requirements

### Requirement: Ingresar después de restablecer la contraseña
Al restablecer la contraseña, la tienda SHALL cerrar la sesión que abre el cambio y SHALL llevar a «Ingresar», con un aviso de que la contraseña se cambió.

#### Scenario: Contraseña nueva
- **WHEN** el cliente restablece su contraseña desde el enlace del correo
- **THEN** llega a «Ingresar» sin sesión y ve «Tu contraseña se cambió. Ingresa con tu correo y la contraseña nueva»

### Requirement: Errores de la cuenta en el idioma de la tienda
Los errores al cambiar la contraseña o el correo y al restablecer la contraseña SHALL mostrarse en el idioma de la tienda según su código.

#### Scenario: Contraseña actual incorrecta
- **WHEN** el cliente escribe mal su contraseña actual en «Cambiar contraseña»
- **THEN** ve «La contraseña actual no es correcta» y no el mensaje de Vendure en inglés

### Requirement: Datos personales bloqueados durante una compra
Con un carrito reservado o un pedido de un taller sin despachar, el servidor SHALL rechazar cambios del nombre, el celular, la cédula o RUC y el correo del cliente. La página SHALL explicarlo con un enlace al pedido. La contraseña SHALL poder cambiarse.

#### Scenario: Pago en revisión
- **GIVEN** un cliente con el comprobante de un taller en revisión
- **WHEN** intenta cambiar su celular
- **THEN** el servidor lo rechaza y «Mi perfil» muestra el aviso con el pedido

### Requirement: Filtros de búsqueda bajo el encabezado visible
La barra de filtros de /search SHALL quedar fija justo bajo el encabezado visible y SHALL subir con él cuando la barra de menús se esconde.

#### Scenario: Desplazarse hacia abajo
- **WHEN** el cliente baja por los resultados y la barra de menús se esconde
- **THEN** los filtros suben con el encabezado sin dejar un hueco
