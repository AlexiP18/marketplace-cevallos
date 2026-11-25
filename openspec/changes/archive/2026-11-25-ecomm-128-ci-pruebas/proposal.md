## Why
ECOMM-128: https://linear.app/joel-penaloza/issue/ECOMM-128

Auditoría externa, hallazgo A1: `.gitlab-ci.yml` no corría las pruebas del servidor (pagos, reservas, permisos, JWT y bodega) ni revisaba dependencias.

## What Changes
- **Job `server-tests`** (verify): `npm ci` y `node --test test/*.test.cjs` en `apps/server`. Corre con `APP_ENV=dev` y un `JWT_SECRET` de prueba para saltar las comprobaciones de arranque de producción; no necesita base de datos ni Redis. Bloquea el pipeline.
- **Job `dependency-audit`** (verify): `npm audit --audit-level=high` con `allow_failure: true`, para que se vea en cada pipeline. Las altas que quedan son internas de Vendure (ECOMM-126), y un job bloqueante detendría cada despliegue.

No cambia comportamiento de la aplicación (`skip_specs: true`).

## Impact
Solo CI. El pipeline de cada MR y de `main` suma unos minutos por el `npm ci` del nuevo job.
