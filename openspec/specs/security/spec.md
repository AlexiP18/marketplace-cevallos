# Seguridad de autenticación y transporte

## Purpose
Definir la protección de credenciales, transporte, contenido y sesiones con autorización vigente por canal.

## Requirements

### Requirement: RNF-01 Contraseñas y transporte
Las contraseñas SHALL almacenarse mediante bcrypt con coste mínimo 10 (configurado en 12). Las nuevas contraseñas SHALL tener de 8 a 72 caracteres. Producción SHALL aceptar exclusivamente tráfico externo HTTPS con TLS 1.3 mediante el proxy de despliegue y redirigir HTTP con 308. La clave JWT SHALL residir fuera del repositorio.

#### Scenario: Producción incompleta
- **WHEN** falta clave JWT, origen público HTTPS o lista de orígenes permitidos
- **THEN** el servidor rechaza el arranque en producción

### Requirement: RNF-01 API y contenido
Las credenciales y filtros SHALL pasarse como valores parametrizados a la base de datos. El frontend SHALL sanear HTML de productos y descripciones de pago antes de insertarlo en el documento. La API SHALL usar lista explícita de orígenes CORS y prevención CSRF. Las cookies del storefront SHALL ser HttpOnly, SameSite=Lax y Secure en producción.

#### Scenario: Contenido HTML no confiable
- **WHEN** se presenta una descripción de producto que contiene código ejecutable
- **THEN** se sanea el contenido y no se ejecuta ese código en el navegador

### Requirement: RNF-02 JWT y permisos
Cada token SHALL contener identidad (`sub`), rol (`role`), sesión (`jti`), emisión y caducidad, emisor y audiencia. Solo se SHALL aceptar HS256 con la clave configurada. Un identificador interno de sesión sin JWT SHALL rechazarse. La autorización por canal SHALL consultar los permisos actuales de Vendure; una firma válida no SHALL permitir eludir una revocación o elevar privilegios.

#### Scenario: Token alterado, caducado o revocado
- **WHEN** se solicita un recurso con un JWT alterado, caducado o con sesión revocada
- **THEN** la API devuelve HTTP 401

#### Scenario: Permisos insuficientes
- **WHEN** un usuario solicita un recurso protegido sin el permiso requerido
- **THEN** la API devuelve HTTP 403

### Requirement: Cierre de sesión
Cerrar sesión SHALL revocar la sesión de Vendure y eliminar el JWT del almacenamiento del cliente. Se SHALL conservar la comprobación de revocación en el servidor, por lo que la autorización combina JWT con sesiones revocables.

#### Scenario: Reutilización del token tras cerrar sesión
- **WHEN** se solicita un recurso protegido con el token de una sesión cerrada
- **THEN** el servidor rechaza el acceso por revocación

### Requirement: Configuración de producción sin modo de desarrollo
El servidor no SHALL arrancar en modo de desarrollo (`APP_ENV=dev`) si su origen público configurado es https y no es local. El IDE de GraphQL SHALL registrarse solo en desarrollo.

#### Scenario: Error de configuración
- **GIVEN** `APP_ENV=dev` y `PUBLIC_API_ORIGIN=https://marketplace-cevallos.com`
- **WHEN** el servidor arranca
- **THEN** se detiene con «APP_ENV=dev no se permite con un PUBLIC_API_ORIGIN público»

### Requirement: Assets sin contenido ejecutable
El sistema SHALL aceptar como assets solo imágenes raster (JPEG, PNG, WebP, GIF y AVIF), comprobando también su contenido. El selector de imágenes del dashboard SHALL mostrar solo esos formatos al elegir archivos, descartar los demás al arrastrar e indicar los formatos permitidos. `/assets` SHALL responder con `nosniff` y una CSP que impida ejecutar scripts, y SHALL entregar como descarga cualquier archivo que no sea una imagen raster.

#### Scenario: SVG con script
- **WHEN** alguien sube un SVG, aunque lo declare como `image/png` o le ponga extensión `.png`
- **THEN** la subida se rechaza y no se guarda ningún archivo

#### Scenario: Selector de imágenes
- **WHEN** un almacenista abre «Seleccionar imagen» y elige subir desde la computadora
- **THEN** la ventana de archivos no muestra los SVG y el modal indica «Formatos permitidos: JPG, PNG, WebP, GIF o AVIF»

#### Scenario: Archivo antiguo no raster
- **GIVEN** un SVG guardado antes de esta regla
- **WHEN** se abre su dirección en `/assets`
- **THEN** se descarga, con una CSP `sandbox`, en vez de mostrarse en el origen del dashboard

### Requirement: Dashboard solo para talleres activos
El dueño y el personal de un taller SHALL iniciar sesión en el dashboard solo si el taller está activo. Con la contraseña correcta, un taller pendiente, rechazado o suspendido SHALL recibir el motivo. Rechazar o suspender un taller SHALL cerrar las sesiones abiertas de su dueño y su personal, y las operaciones de bodega SHALL exigir un taller activo.

#### Scenario: Taller pendiente
- **GIVEN** un taller registrado que espera aprobación
- **WHEN** su dueño inicia sesión con la contraseña correcta
- **THEN** no entra y ve «Tu taller todavía está en revisión»

#### Scenario: Suspensión con sesión abierta
- **GIVEN** el dueño de un taller activo con sesión iniciada
- **WHEN** el superadministrador suspende el taller
- **THEN** la siguiente petición con esa sesión responde 401 y un nuevo inicio de sesión muestra «Tu taller está suspendido»

### Requirement: Límite de intentos
La API SHALL limitar los intentos de inicio de sesión (contando solo los fallidos, por usuario y origen), restablecimiento de contraseña, registro de clientes y talleres, envío de comprobantes y cupones. Los topes globales de registro SHALL contar solo los registros creados. Al superar el límite SHALL responder «Demasiados intentos» sin bloquear a otros usuarios ni orígenes.

#### Scenario: Contraseña equivocada repetida
- **WHEN** alguien intenta 11 veces en 15 minutos iniciar sesión con el mismo usuario
- **THEN** el intento 11 responde «Demasiados intentos. Espera N minutos e inténtalo de nuevo», con N los minutos hasta que vence el primer fallo; otro usuario, y el mismo usuario desde otro origen, siguen pudiendo entrar

### Requirement: Espera tras el límite de intentos
La respuesta «Demasiados intentos» SHALL indicar cuántos minutos faltan para el siguiente intento admitido y SHALL llevar los segundos en `extensions.retryAfterSeconds`; si la espera no se puede calcular, SHALL decir «Espera unos minutos».

#### Scenario: Espera del registro de talleres
- **GIVEN** tres intentos de registro con el mismo correo a los 0, 10 y 20 minutos
- **WHEN** a los 30 minutos llega un cuarto intento
- **THEN** la API responde «Demasiados intentos. Espera 30 minutos e inténtalo de nuevo» con `retryAfterSeconds` 1800

### Requirement: Tienda solo para clientes
La Shop API SHALL rechazar el inicio de sesión de un usuario que sea administrador, sea superadministrador, de un taller o personal de bodega, con el error genérico de credenciales, sin importar el estado del taller.

#### Scenario: Taller bloqueado
- **GIVEN** el administrador de un taller bloqueado por 3 strikes
- **WHEN** inicia sesión en la Shop API con su contraseña correcta
- **THEN** recibe el error genérico y no obtiene una sesión que sirva en el dashboard

### Requirement: Sesiones al cambiar la contraseña del cliente
Al restablecer la contraseña de un cliente SHALL cerrarse todas sus sesiones. Al cambiarla desde su perfil SHALL cerrarse las demás y conservarse la actual. Un cliente bloqueado o suspendido SHALL poder restablecerla, sin quedar con sesión.

#### Scenario: Sesión robada
- **GIVEN** un cliente con sesión abierta en otro dispositivo
- **WHEN** cambia la contraseña desde «Mi perfil»
- **THEN** la sesión del otro dispositivo deja de servir y la suya sigue activa

### Requirement: Límite de intentos de cupones
Aplicar un cupón SHALL admitir como máximo 10 códigos fallidos por hora y sesión. El mensaje SHALL ser el mismo si el código no existe o si no aplica al pedido.

#### Scenario: Diccionario de códigos
- **WHEN** un comprador prueba 11 códigos inválidos en una hora
- **THEN** el undécimo intento se rechaza con «Demasiados intentos» sin consultar el código

### Requirement: Scripts permitidos en la tienda
En producción, la política de seguridad de contenidos de la tienda SHALL permitir solo scripts propios y los del SDK de PayPal.

#### Scenario: Script inyectado de otro dominio
- **WHEN** una página de la tienda intenta cargar un script desde un dominio que no es la tienda ni PayPal
- **THEN** el navegador lo bloquea

### Requirement: Límite de intentos compartido
Con Redis configurado, los contadores del límite de intentos SHALL compartirse entre los procesos de la API y conservarse tras un reinicio. Si Redis no responde, SHALL aplicarse el límite en memoria.

#### Scenario: Reinicio de la API
- **GIVEN** un comprador con 10 cupones fallidos en la última hora
- **WHEN** la API se reinicia y vuelve a probar un cupón
- **THEN** el intento sigue rechazado con «Demasiados intentos»
