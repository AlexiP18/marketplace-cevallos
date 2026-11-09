---
type: minor
areas:
  - site
  - platform.i18n
  - products
  - collections
  - search
  - account
  - authentication
  - cart
  - checkout
  - orders
  - seller
  - shopping
  - tooling
---

## Intent

Convertir la tienda en un marketplace de calzado con búsqueda permanente, categorías reales, talleres públicos, favoritos locales y español como idioma inicial, conservando inglés y alemán.

## Invariants

Vendure sigue validando precios, variantes, stock, reservas y pagos. Los favoritos solo guardan identificador, nombre y slug en este navegador; no almacenan precios, inventario ni credenciales. No se atribuyen productos a talleres sin un vínculo público comprobable. El sonido está apagado inicialmente y requiere activación explícita.

## Integration guidance

Usar el lockfile existente; no se añaden dependencias. La ruta sin idioma abre en español; los enlaces /en y /de siguen disponibles. El servidor debe incluir la consulta pública activeSellerProfiles del plugin multivendedor. La consulta se limita a perfiles activos y campos públicos. PRODUCT.md y el brief de Impeccable registran la dirección; DESIGN.md registra la interfaz validada. Los recursos de sonido conservan su licencia y procedencia en features/shopping/audio.

## Verification

Comprobar idiomas, búsqueda y filtros, favoritos vacíos y guardados, persistencia tras recargar, cierre por Escape y retorno de foco. Verificar que no hay audio sin consentimiento y que se respeta movimiento reducido. Ejecutar pruebas, lint, tipos, build y validación OpenSpec. Revisar escritorio y móvil sin confirmar pedidos ni efectuar cobros; el gesto táctil y la audición en un teléfono físico requieren verificación en ese dispositivo.
