## Why
ECOMM-103: https://linear.app/joel-penaloza/issue/ECOMM-103

El usuario quiere que cada almacén pueda guardar las fotos de sus productos en su propia cuenta de Cloudinary. Habría dos modos: el almacenamiento del sistema por defecto (ECOMM-102) o la cuenta del almacén cuando la tiene conectada.

**Decisiones del usuario (18/11):**
- Solo se trasladan las fotos de productos.
- Si la cuenta del almacén falla, la foto se queda en el sistema y el panel avisa.

## What Changes
- **Conexión:** Multivendedor → Imágenes permite conectar una cuenta con cloud name, API key y API secret.
  - Se verifica con Cloudinary.
  - El secreto se cifra con `PAYMENT_CREDENTIALS_KEY`, como el de PayPal.
  - No se admite la cuenta del marketplace.
- **Traslado:** al crear o actualizar un producto de un único taller con cuenta conectada, un trabajo del Worker mueve sus fotos a esa cuenta. Su identificador pasa a ser `cuenta/<cloud>/…`.
  - No se mueven el logo, los QR de cobro, la foto personal, el fondo de la tienda ni las imágenes asignadas a otro taller.
- **Si falla:** la foto se queda en el sistema. El error se guarda con un motivo comprensible y aparece en la página y en las alertas del dashboard.
- **Copias del sistema:** se borran a los 8 días con una tarea programada, porque la tienda guarda páginas en caché hasta una semana.
- **Borrado y desconexión:**
  - borrar una imagen trasladada la elimina de la cuenta del taller, si sigue conectada;
  - al desconectar, las fotos nuevas vuelven al sistema y las trasladadas se siguen viendo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `admin-platform`: cuenta de Cloudinary propia del taller.

## Impact
- **Plugin `MediaPlugin`:**
  - entidades `seller_media_account` y `media_pending_deletion`, con la migración `1791777800000`;
  - API de administración;
  - página y alerta del dashboard;
  - cola `media-move-product-images` y tarea `media-delete-moved-copies`.
- **`MediaStorageStrategy`:** entrega y lee los identificadores `cuenta/…`.
- **Acoplamiento:** una consulta de solo lectura sobre las tablas de multivendor, documentada en la guía de arquitectura.
