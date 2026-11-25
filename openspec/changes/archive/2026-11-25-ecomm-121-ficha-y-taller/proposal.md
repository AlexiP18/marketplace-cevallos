## Why
ECOMM-121: https://linear.app/joel-penaloza/issue/ECOMM-121

El propietario pidió:

- **Ficha de producto:** desde que la barra de menús se esconde al bajar (ECOMM-115), la galería queda con un hueco encima. Estaba fija a 160 px (`lg:top-40`), la altura del encabezado con la barra visible.
- **«Mide tu pie»:** sin cabecera ni pie fijos, el título y el botón de cerrar se perdían al desplazarse.
- **Tabla de tallas del modal:** no indicaba qué números tiene el modelo.
- **Página del taller:** el correo y el teléfono solo estaban detrás de botones; se piden en texto.

## What Changes
- **Galería de la ficha:** se fija bajo el alto visible del encabezado (`--header-offset`, que calcula la barra de menús) y sube con él cuando la barra se esconde.
- **Modal «Mide tu pie»:**
  - cabecera fija con ícono de regla, título, descripción y botón de cerrar;
  - pie fijo con un consejo de medida, «Cerrar» y, si aplica, «Elegir número»;
  - en la ficha, la tabla añade la columna «En este modelo» (Disponible, Agotado o No se fabrica), con fila verde y marca para los disponibles, y una leyenda.
- **Página del taller:** teléfono y correo en texto (`tel:` y `mailto:`) antes de los botones.
- **Correo del taller:**
  - el correo es el de administración del perfil, visible por defecto;
  - el taller puede ocultarlo en «Mi almacén», con el nuevo interruptor «Correo»;
  - nuevo campo público `contactEmail`, nulo si el taller lo oculta.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: requisitos nuevos, «Ficha bajo el encabezado y ayuda de tallas del modelo» y «Contacto del taller en texto».
- `seller-management`: requisito nuevo, «Correo visible del taller».

## Impact
- **Tienda:** ficha, modal de medida, barra de menús y página del taller.
- **Servidor:** migración `1791778300000-workshop-storefront-email`, que agrega la columna `showEmail` con valor verdadero por defecto. Campo `contactEmail` en la Shop API e interruptor en «Mi almacén».
