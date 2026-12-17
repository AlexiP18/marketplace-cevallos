## ADDED Requirements

### Requirement: Bandeja de carga del comprobante
El paso de pago SHALL ofrecer una zona para soltar el comprobante o buscarlo en el equipo. El archivo elegido SHALL aparecer en una tarjeta con su tipo (PDF o imagen), su nombre y su estado: leyendo con avance, comprimiendo, listo con el peso final, o error con el motivo. La tarjeta SHALL tener un botón para retirar el archivo y, tras un error de lectura, uno para reintentar. Las reglas de tipo y tamaño del comprobante no SHALL cambiar.

#### Scenario: Foto pesada comprimida
- **GIVEN** el comprador en el paso de pago con una reserva vigente
- **WHEN** suelta una foto de 3,7 MB
- **THEN** la tarjeta muestra que comprime y luego el peso antes y después de comprimir

#### Scenario: Archivo no admitido
- **WHEN** el comprador elige un GIF o un PDF de más de 512 KB
- **THEN** la tarjeta muestra el motivo y el comprobante no se envía

### Requirement: Estados vacíos y sin conexión ilustrados
El carrito lateral vacío SHALL mostrar una bolsa ilustrada, un título, una descripción y un enlace para explorar el calzado. La pila de avisos del comprador sin avisos SHALL mostrar una campana dormida. Sin conexión, la tienda SHALL mostrar un aviso «Sin conexión a internet» con un botón para reconectar, y al volver la red SHALL anunciar «Conectado» y retirar el aviso. Las ilustraciones no SHALL animarse en bucle.

#### Scenario: Se pierde la conexión
- **GIVEN** el comprador navegando la tienda
- **WHEN** el equipo pierde la conexión
- **THEN** aparece el aviso sin conexión y el botón «Reconectar» no lo retira mientras no haya red

#### Scenario: Vuelve la conexión
- **WHEN** la red vuelve
- **THEN** el aviso anuncia «Conectado» y se retira solo

### Requirement: Vitrina de modelos del taller
La página de un taller con dos o más modelos con foto SHALL mostrar bajo su encabezado una vitrina con hasta 6 de sus modelos en un orden distinto en cada carga. Cada miniatura SHALL mostrar el nombre y el precio; al pasar el cursor, enfocarla o moverse con las flechas, la vitrina SHALL mostrar la foto grande, la descripción y un enlace a la ficha del modelo.

#### Scenario: Taller con varios modelos
- **GIVEN** un taller con 5 modelos con foto
- **WHEN** el comprador abre la página del taller
- **THEN** la vitrina muestra los 5 modelos con nombre y precio, y al recargar cambia el orden

#### Scenario: Taller con un solo modelo
- **GIVEN** un taller con un solo modelo con foto
- **WHEN** el comprador abre la página del taller
- **THEN** la página no muestra la vitrina
