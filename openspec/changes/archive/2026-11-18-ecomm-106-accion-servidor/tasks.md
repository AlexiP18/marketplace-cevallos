## Implementation
- [x] 1.1 Detección y recarga única con aviso traducido.
- [x] 1.2 `catch` de direcciones y checkout, red de seguridad global y `error.tsx`.
- [x] 1.3 Mensajes de direcciones traducidos.
- [x] 1.4 Pruebas, tipos, build y MR.

## Evidence
- **Producción, 18/11:** el id `40b889…` no está en el `server-reference-manifest.json` del build activo, y el log de `cevallos-storefront` tiene 11 «Failed to find Server Action» en 40 minutos.
- **Pruebas:**
  - la acción de un build anterior recarga una vez con aviso;
  - los demás errores siguen su curso;
  - si el error persiste no hay segunda recarga.
- **Checks:**
  - tienda: 128 pruebas, con las 2 nuevas y la de arquitectura;
  - `check-types`;
  - `next build`.
- **El build detectó** que `error.tsx` debe llevar `'use client'` aunque solo reexporte. La regla de arquitectura ahora admite esa directiva como primera línea, y nada más.
- **Revisión de GitLab Duo en !61:** sin `sessionStorage` (modo privado estricto) la protección contra bucles no funcionaba. Ahora la marca de recarga queda en `window.name`, que sobrevive a la recarga de la misma pestaña y conserva el resto de su contenido. Prueba nueva con el almacenamiento bloqueado: recarga una vez y la segunda no. La tienda pasa sus 129 pruebas.
- **Segunda revisión de GitLab Duo:** si `sessionStorage` se lee pero no admite escrituras (`QuotaExceededError`), la marca quedaba en `window.name` y no se leía. Ahora se leen las dos y cuenta la más reciente. Prueba nueva; la tienda pasa sus 130 pruebas.
