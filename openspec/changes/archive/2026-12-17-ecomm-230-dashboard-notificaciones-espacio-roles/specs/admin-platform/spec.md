## ADDED Requirements

### Requirement: Panel de notificaciones en la campana
La campana del encabezado del dashboard SHALL mostrar cuántos avisos sin leer y alertas activas hay, y abrir un panel con los avisos del almacén agrupados por tipo y las alertas del dashboard. El panel SHALL tener búsqueda, un filtro «Sin leer / Todas», un botón para marcar cada aviso como leído y otro para marcarlos todos, y enlaces al pedido o al envío. El panel SHALL abrirse y cerrarse con Alt + Mayús + N.

#### Scenario: Marcar un aviso como leído
- **GIVEN** un almacén con 15 avisos sin leer
- **WHEN** el usuario abre la campana y marca uno como leído
- **THEN** el panel y la campana muestran 14 sin leer

#### Scenario: Buscar un aviso
- **WHEN** el usuario escribe «comprobante» en la búsqueda del panel
- **THEN** el panel muestra solo los avisos y alertas que contienen esa palabra, o un mensaje si ninguno coincide


### Requirement: Campana dormida sin avisos
Sin avisos que mostrar, el panel de la campana y la página «Notificaciones» SHALL mostrar una campana dormida con la explicación de qué avisos llegan ahí. La campana SHALL despertar y sonar al tocarla, al pasar el cursor o con el foco del teclado, sin animarse en bucle.

#### Scenario: Sin avisos
- **GIVEN** un almacén sin avisos sin leer
- **WHEN** el usuario abre la campana
- **THEN** ve la campana dormida y un botón para mostrar los avisos leídos

### Requirement: Medidor del espacio de imágenes
Multivendedor → Imágenes SHALL mostrar en la columna derecha el espacio usado y el cupo del taller, con el porcentaje, lo que sigue funcionando y si la subida de imágenes nuevas al sistema está disponible o en pausa. Desde el 80 % sin Cloudinary, el medidor SHALL ofrecer conectar Cloudinary y liberar espacio.

#### Scenario: Taller sin espacio
- **GIVEN** un taller sin Cloudinary que usa todo su cupo
- **WHEN** abre Imágenes
- **THEN** el medidor indica que la subida de imágenes nuevas al sistema está en pausa y ofrece conectar Cloudinary

#### Scenario: Taller con Cloudinary
- **GIVEN** un taller con Cloudinary conectado
- **WHEN** abre Imágenes
- **THEN** el medidor indica que las fotos de productos van a su Cloudinary y la subida sigue disponible

### Requirement: Aviso sin conexión en el dashboard
Cuando el navegador pierde la red, el dashboard SHALL mostrar el aviso «Sin conexión a internet» sin ocultar lo ya cargado, con un botón «Reconectar». Al volver la red, el aviso SHALL anunciar la reconexión y retirarse solo.

#### Scenario: Se pierde la conexión
- **WHEN** el equipo del usuario pierde la conexión
- **THEN** aparece el aviso y el botón «Reconectar» no lo retira mientras no haya red
