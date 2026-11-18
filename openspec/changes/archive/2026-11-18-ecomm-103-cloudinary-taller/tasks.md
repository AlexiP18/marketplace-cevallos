## Implementation
- [x] 1.1 Entidades, migración, servicio, API y plugin de la cuenta del taller.
- [x] 1.2 Traslado de fotos de productos, imágenes protegidas, aviso y borrado diferido.
- [x] 1.3 Página Multivendedor → Imágenes y alerta del dashboard.
- [x] 1.4 Pruebas y prueba local.
- [x] 1.5 Checks completos y MR.

## Evidence
- **API local** como taller Nike:
  - estado correcto;
  - conectar la cuenta del marketplace → rechazado;
  - credenciales falsas → rechazado por Cloudinary;
  - el superadmin ve `workshop: false` sin error.
- **Fallo real:** con una cuenta de credenciales inválidas, la edición del producto 88 dejó su foto en el sistema. El Worker registró el error, y la página y la campana del dashboard muestran «Las credenciales ya no son válidas…».
- **Desconexión:** la página vuelve a «Sistema · en uso» y la alerta desaparece.
- **Pruebas:** 8 de `seller-media-account` y 10 de `media-storage`, todas con Cloudinary simulado.
- **Menú móvil (390×844):** «Imágenes» no aparecía en Multivendedor, porque el dashboard descarta un `navMenuItem` si la sección aún no existe. Ahora se añade con un modificador de `navSections` y aparece.
- **Checks:**
  - servidor: 256 pruebas;
  - tipos del servidor, del dashboard y de la tienda;
  - build, con la migración en `dist`;
  - `deployment-checks`;
  - `spec:validate`.

## Pendiente
- Traslado correcto con una segunda cuenta real de Cloudinary: no se pudo probar en local porque solo existe la cuenta del marketplace.
- Despliegue y verificación en producción, tras ECOMM-102 y la confirmación del usuario.
