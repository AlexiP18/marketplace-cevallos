## Why
ECOMM-178: https://linear.app/joel-penaloza/issue/ECOMM-178

- **Inicio de sesión en blanco:** al cambiar de cuenta, el inicio de sesión del dashboard a veces quedaba en blanco hasta pulsar Ctrl+Shift+R.
- **Pagos con PayPal:** el almacén no veía el modal de compra cuando el comprador pagaba con PayPal. El pago se confirma antes de la siguiente consulta, y «Pago confirmado» solo salía como mensaje flotante.
- **Imágenes:** «Volver al sistema» usaba una alerta del navegador, y Cloudinary no tenía un botón para desconectar.

## What Changes
- **Dependencias del dashboard:** el servidor de desarrollo las prepara al arrancar (`optimizeDeps.include`), con las que usan las extensiones (`fabric`, `bwip-js`, `qrcode`, `@zxing/library`, `@formepdf/*`…). Antes las descubría al abrir una página y cambiaba la versión de los módulos con la sesión abierta.
- **Pago confirmado:** si no lo aprobó esta pestaña, abre el modal de proceso de compra. El aviso dice si se pagó con PayPal.
- **Imágenes:**
  - «Desconectar» en la tarjeta de Cloudinary, con confirmación en un modal;
  - «Volver al sistema» abre un modal que pide desconectar Cloudinary primero.

## Impact
- Sin contratos nuevos ni migraciones. Cambia el texto del aviso «Pago confirmado».
