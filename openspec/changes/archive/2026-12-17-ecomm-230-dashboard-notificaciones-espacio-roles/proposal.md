## Why

- La campana del encabezado solo mostraba un menú de alertas con un enlace a «Notificaciones»: no se podían leer, buscar ni marcar los avisos desde ahí.
- Sin avisos, el dashboard mostraba «No tienes avisos.» sin más.
- El consumo del espacio de imágenes era una barra dentro de la tarjeta «Sistema».
- «Usuarios del almacén» describía cada perfil en una frase, sin decir qué puede hacer cada uno.
- Sin conexión, el dashboard fallaba en silencio.

## What Changes

- Panel de notificaciones en la campana, con búsqueda, filtro «Sin leer / Todas», grupos por tipo, marcar como leído y el atajo Alt + Mayús + N. Las alertas del dashboard siguen dentro del panel.
- Campana dormida cuando no hay avisos, en el panel y en «Notificaciones».
- Medidor del espacio de imágenes en la columna derecha de Multivendedor → Imágenes.
- Lista del personal con iniciales y perfil, y matriz de solo lectura de los permisos de cada perfil.
- Aviso «Sin conexión a internet» con botón para reconectar.

## Impact

- Capacidades: `admin-platform` y `seller-management`.
- Código: dashboard de los plugins `shipping`, `media` y `multivendor`, y `plugins/shared/dashboard`. Los permisos de bodeguero y despachador pasan a `multivendor/warehouse-role-matrix.ts` con los mismos valores. Sin migraciones ni dependencias nuevas.
