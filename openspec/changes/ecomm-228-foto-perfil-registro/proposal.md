## Why

- El cliente no tenía foto de perfil.
- El registro ya estaba en dos paneles (ECOMM-213), pero sin íconos en los campos, sin señal de un correo bien escrito y sin aviso del tratamiento de datos.

## What Changes

- Foto de perfil con recorte circular, zoom y giro, y tamaño máximo: 5 MB la foto elegida, 512 KB el recorte enviado.
- Tabla `customer_avatar` y operaciones de la Shop API para consultar, guardar y quitar la foto.
- Registro con íconos, marca de correo con formato válido, aviso del tratamiento de datos y botón con indicador de carga.

## Impact

- Capacidad: `storefront-shopping`.
- Servidor: plugin `marketplace` (entidad, servicio, resolver), migración `1791781700000-add-customer-avatar` y regla de límite de intentos.
- Tienda: perfil y registro.
