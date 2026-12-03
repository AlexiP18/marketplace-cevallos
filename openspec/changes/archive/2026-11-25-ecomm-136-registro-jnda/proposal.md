## Why
ECOMM-136: https://linear.app/joel-penaloza/issue/ECOMM-136

En `/seller-registration`:
- dos almacenistas podían registrar el mismo N.° de calificación artesanal JNDA;
- en los pasos 3 y 4, un campo sin texto de ayuda quedaba desplazado respecto al de al lado;
- la pantalla final mostraba las huellas de las aceptaciones, que no aportan al solicitante.

## What Changes
- **Servidor (`multivendor`):**
  - `jndaKey` compara la calificación sin mayúsculas, espacios ni separadores.
  - `SellerRegistrationService.assertJndaAvailable` / `isJndaAvailable` se usan en el registro y en la edición del perfil (los talleres rechazados no cuentan).
  - Shop API `sellerJndaAvailable`, con límite de 20 consultas por hora e IP.
- **Tienda:**
  - Al pasar del paso 2 y al registrar, la calificación de otro taller se marca en su campo.
  - `FormItem` usa `content-start`: en una fila de dos columnas, el campo más bajo ya no reparte su alto entre la etiqueta, el input y el mensaje. Corrige «Confirmar contraseña» (con su icono) y «Tipo de cuenta».
  - Se quita la constancia de aceptaciones de la pantalla final y de la consulta del registro.

## Impact
- **Base de datos:** sin migración. Si ya hay calificaciones repetidas, quedan como están, pero el taller no puede volver a guardarlas hasta corregirlas.
- **Evidencia del consentimiento:** sigue guardándose y la ve el superadministrador.
