## Implementation
- [x] 1.1 Servicio de cupo, interceptor de `createAssets` y estado con uso y cupo.
- [x] 1.2 Barra de uso, sugerencia y alerta en el dashboard.
- [x] 1.3 Traslado de las fotos existentes al conectar Cloudinary.
- [x] 1.4 Runbook: sistema en disco y sin `CLOUDINARY_URL` en producción.
- [x] 1.5 Pruebas, prueba local, checks y MR.

## Evidence
- **Local en disco** (sin `CLOUDINARY_URL`), con `WORKSHOP_IMAGE_QUOTA_GB=0.007` (7,2 MB) y el taller Nike en 6,3 MB (88 %):
  - la primera subida de 0,97 MB se aceptó (102 %);
  - la segunda se rechazó con «Alcanzaste el límite… conecta tu cuenta de Cloudinary en Multivendedor → Imágenes…»;
  - la página muestra la barra al 100 % con el aviso, y la campana muestra la alerta.
- **Al conectar la cuenta de Cloudinary del usuario como cuenta propia de Nike**, se trasladaron sus 4 fotos de producto. Se quedaron en el sistema:
  - el logo;
  - una foto de producto que también es el fondo de la tienda (protegida);
  - dos imágenes sin producto.

  La tienda las sirve desde el CDN de la cuenta del taller (WebP, 200), y la protegida desde el disco. Esto cierra también la prueba pendiente de ECOMM-103: un traslado correcto con una cuenta real.
- **Checks:**
  - servidor: 263 pruebas, con 3 de `workshop-storage-quota`. La prueba de configuración de `media-storage` se ajustó a la nueva opción `workshopQuotaBytes`;
  - tipos del servidor y del dashboard;
  - build;
  - `deployment-checks`;
  - `spec:validate`.
