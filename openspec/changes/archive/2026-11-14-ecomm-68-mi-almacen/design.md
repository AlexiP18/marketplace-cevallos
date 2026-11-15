## Datos
- `workshop_storefront` es una fila por perfil (1:1, `ON DELETE CASCADE`), con columnas explícitas y restricciones `CHECK` para el tipo de fondo, el ángulo y el oscurecimiento. La imagen es un `Asset` con `ON DELETE SET NULL`.
- Sin fila, la Shop API devuelve `storefront: null` y la tienda conserva el diseño de ECOMM-66; el dashboard muestra los valores por defecto. No hace falta migrar datos.

## Validación y CSS
- `workshop-theme.ts` es un módulo puro: galería de fondos, valores por defecto, `mergeWorkshopStorefront()` (valida y normaliza) y `resolveWorkshopTheme()` (CSS del fondo y colores de texto). El servicio es la autoridad; el dashboard usa el mismo módulo para la vista previa y para avisar antes de enviar.
- El CSS del fondo se arma solo con valores validados: códigos de la galería, colores `#rrggbb` y ángulos enteros. Los patrones de la galería son SVG en `data:` generados en el servidor.
- El color del texto (blanco u oscuro) se elige por contraste WCAG en el peor caso de los colores del fondo; sobre una imagen el texto es blanco y el oscurecimiento va del 20 al 80 %.
- La imagen debe ser `IMAGE` y pertenecer al canal del almacén. Si después se elimina, la vista vuelve al fondo de la galería.
- Textos: se quitan los caracteres de control y se compactan los espacios; «Sobre el taller» conserva los párrafos. Límites: lema 140, descripción 1500 y horario 200 caracteres. La tienda los muestra como texto, sin HTML.
- La tienda vuelve a validar (`features/seller/workshops/theme.ts`): rechaza CSS con `;`, llaves, `<`/`>`, `\`, `expression(` o `url()` que no sea un SVG en `data:`, y corrige colores inválidos. Es defensa en profundidad, porque el valor termina en un atributo `style`.

## Permisos
- Las tres operaciones de la Admin API exigen `UpdateSeller`. El servicio busca el perfil del canal activo: un almacén solo ve y cambia el suyo. El superadministrador, en el canal por defecto, no tiene perfil y el dashboard le oculta estas rutas.
- `updateSellerProfile` ya limitaba al canal propio. Ahora, además, los cambios a `administrator` (cuenta de acceso del dueño) exigen ser ese administrador o el superadministrador. Los coadministradores comparten el rol `seller-admin-*` y antes podían cambiar el correo de acceso del dueño.
- `financialInstitutions` admite `UpdateSeller` y devuelve solo las instituciones activas, que son las que acepta la validación de cuentas. «Mi almacén» agrega como opción las instituciones de las cuentas actuales, aunque estén inactivas, para poder conservarlas.

## Tienda
- La cabecera usa el fondo (CSS o `next/image` con una capa negra de oscurecimiento) y los colores: contactos en el color principal y el botón del catálogo mayorista en el de acento. «Sobre el taller» y el horario van en tarjetas debajo de la cabecera.
- El listado muestra una franja con el fondo del taller y su lema.
- La caché de los perfiles sigue en `minutes` con la etiqueta `seller-profiles`: los cambios llegan a la tienda en pocos minutos. El dashboard lo avisa al guardar.
- La meta descripción usa el lema si existe.

## Riesgos
- «Ver mi página» deduce la URL de la tienda: en desarrollo cambia el puerto 3000 por 3001, y en producción usa el mismo dominio, porque Nginx sirve las dos aplicaciones.
- Una imagen muy clara con poco oscurecimiento puede reducir el contraste. El mínimo del 20 % y la vista previa lo mitigan, pero no lo garantizan.
