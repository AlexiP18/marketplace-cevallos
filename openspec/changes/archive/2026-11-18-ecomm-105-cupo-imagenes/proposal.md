## Why
ECOMM-105: https://linear.app/joel-penaloza/issue/ECOMM-105

**Decisión del usuario (18/11):**
- Cada almacén tiene un máximo de 5 GB de imágenes en Vendure, en el disco del servidor.
- Al acercarse a ese límite se sugiere usar su propia cuenta de Cloudinary.
- La cuenta de Cloudinary del marketplace no se usa como almacenamiento general (ECOMM-102). Sirve para probar la cuenta propia de un almacén (ECOMM-103).

## What Changes
- **`WorkshopStorageService`:** calcula el uso de cada taller con la suma de `asset.fileSize` de su canal, sin las imágenes `cuenta/…`. El cupo se configura con `WORKSHOP_IMAGE_QUOTA_GB` (por defecto 5).
- **`WorkshopStorageQuotaInterceptor`:** rechaza `createAssets` cuando un taller sin Cloudinary alcanzó su cupo, con un mensaje que sugiere liberar espacio o conectar Cloudinary.
- **Estado:** `SellerCloudinaryStatus` incluye `storageUsedBytes` y `storageQuotaBytes`.
- **Dashboard:** barra de uso en Multivendedor → Imágenes; desde el 80 %, sugerencia de Cloudinary y alerta en la campana (de error al 100 %).
- **Al conectar Cloudinary:** el evento `SellerMediaAccountConnectedEvent` programa el traslado de las fotos de productos existentes del taller, para liberar su cupo.
- **Runbook:** el sistema queda en disco y no se define `CLOUDINARY_URL` en producción.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `admin-platform`: cupo de imágenes del taller.

## Impact
- **Código:**
  - `plugins/media/{workshop-storage.service.ts, workshop-storage-quota.interceptor.ts, events/…, seller-media-account.service.ts, media.plugin.ts, media.options.ts, dashboard/…}`;
  - `vendure-config.ts`.
- **Pruebas:** `test/workshop-storage-quota.test.cjs` y `test/seller-media-account.test.cjs`.
- **Operación:** quitar `CLOUDINARY_URL` del `server.env` de producción antes de desplegar ECOMM-102.
