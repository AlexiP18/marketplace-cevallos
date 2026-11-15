# Métodos de pago del administrador

## Purpose
Delimitar los métodos de pago personalizados disponibles al configurar Vendure.

## Requirements

### Requirement: Métodos disponibles
La configuración de métodos de pago de Vendure SHALL ofrecer el controlador de PayPal y, solo en desarrollo, el método de prueba de Vendure. El controlador de Payphone SHALL dejar de estar disponible y los métodos existentes basados en él SHALL quedar deshabilitados sin borrar su historial.

#### Scenario: Configuración de una pasarela
- **GIVEN** un administrador autorizado en la configuración de métodos de pago
- **WHEN** crea un método de pago
- **THEN** puede elegir el controlador PayPal y no puede elegir Payphone

### Requirement: Credenciales y entorno
El controlador PayPal SHALL admitir Client ID, Client Secret y entorno. La API de tienda SHALL exponer únicamente el Client ID y la moneda del método habilitado, nunca el secreto.

#### Scenario: Edición de argumentos
- **GIVEN** un método de pago basado en PayPal
- **WHEN** el administrador configura sus argumentos
- **THEN** puede introducir las credenciales e indicar el entorno del controlador

### Requirement: Cuenta PayPal de cada taller
Cada taller SHALL poder conectar su propia cuenta PayPal. Sus credenciales SHALL verificarse con PayPal antes de guardarse, y el secreto SHALL almacenarse cifrado y no volver a exponerse.

#### Scenario: Credenciales del taller no válidas
- **GIVEN** el administrador de un taller en la configuración de cobros
- **WHEN** introduce un Client ID y un Secret que PayPal rechaza en el entorno elegido
- **THEN** no se guarda nada y se le explica que revise la aplicación y el entorno

### Requirement: Confirmación con proveedor
El servidor SHALL crear el pedido de PayPal por el importe del pedido de cada taller y SHALL registrar el pago solo si PayPal confirma la captura completada con el mismo importe, la misma moneda y la referencia de ese pedido. Fuera de desarrollo ningún pago SHALL liquidarse sin esa confirmación, aunque el cliente indique una simulación.

#### Scenario: Proveedor rechaza la transacción
- **GIVEN** credenciales e identificador reales para PayPal
- **WHEN** PayPal rechaza la captura
- **THEN** Vendure registra el intento como rechazado y conserva el motivo recibido

#### Scenario: Importe distinto
- **GIVEN** un pedido de PayPal capturado por un importe distinto del total del pedido
- **WHEN** se registra el pago
- **THEN** Vendure lo declina y conserva el motivo

#### Scenario: Simulación solicitada en producción
- **GIVEN** un entorno distinto de desarrollo
- **WHEN** el cliente envía metadatos de simulación o no envía un pedido de PayPal
- **THEN** el pago se declina

## Known limitations

- Fuera de desarrollo no existe pago simulado (ECOMM-60). Los dos pagos simulados registrados en producción antes de ese cambio se conservan por decisión del negocio.
- El QR de una billetera digital es estático y no notifica el pago: la confirmación depende de que el taller apruebe el comprobante en Bodega.
- El PayPal de cada taller requiere `PAYMENT_CREDENTIALS_KEY` en el servidor; sin ella queda deshabilitado. Un carrito con varios talleres implica un cobro de PayPal por taller.
- El controlador PayPal sobre el pedido agregado sigue disponible para métodos ya configurados, pero la tienda no lo ofrece.
