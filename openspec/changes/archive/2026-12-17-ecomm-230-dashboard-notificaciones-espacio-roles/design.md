## Context

ECOMM-230 adapta cinco componentes de devl.dev al dashboard de Vendure 3.7: «Shortcut Sheet», «Bell Quiet», «Limit Reached», «Members & Roles» y «Unplugged». El servidor no tiene `motion` como dependencia, así que las animaciones son CSS (`shared/dashboard/illustrations.css`), de 500 ms o menos y sin bucles.

## Decisions

- El panel reemplaza la campana de Vendure (`toolbarItems` con `order: 'replace'` sobre `alerts`) y muestra las alertas activas de `useAlerts()` en el grupo «Alertas», así que los avisos de comprobantes, espacio y Cloudinary no se pierden. La alerta «notificaciones sin leer» se quitó porque el panel ya cuenta los avisos.
- El conteo de la campana se consulta cada 15 s (ECOMM-144); la lista se pide solo con el panel abierto. Las claves de caché cuelgan de `['shipping-notifications']`, así que marcar como leído en la página o en el panel actualiza los dos.
- El atajo usa Alt + Mayús + N, con modificadores, para no chocar con la escritura (WCAG 2.1.4). El panel es un `Popover` de Vendure: Escape lo cierra y devuelve el foco a la campana.
- El medidor reutiliza `storageUsedBytes` y `storageQuotaBytes`; `storage-state.ts` aplica la misma regla que `WorkshopStorageService.assertCanUpload`: la subida al sistema se detiene al llenarse solo si no hay Cloudinary conectado.
- La matriz sale de `warehouse-role-matrix.ts`: el servicio crea los roles con `WAREHOUSE_STAFF_PERMISSIONS` y la matriz marca cada capacidad según el permiso que exigen las guardas `@Allow` del almacén. Es de solo lectura: sin roles personalizados ni invitaciones, como se acordó.
- El aviso sin conexión es un proveedor de `layout`: envuelve el dashboard y muestra sus `children`. Confirma la red con `GET /health` antes de anunciar «Conectado».

## Risks / Trade-offs

- La campana de Vendure deja de mostrarse; una alerta nueva de otro plugin aparece en el panel sin cambios.
- En pantallas angostas la matriz abrevia los nombres de los perfiles; el lector de pantalla oye el nombre completo.
