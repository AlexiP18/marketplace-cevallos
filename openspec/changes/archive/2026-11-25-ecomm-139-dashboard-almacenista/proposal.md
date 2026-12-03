## Why
ECOMM-139: https://linear.app/joel-penaloza/issue/ECOMM-139

En el dashboard del almacenista:
- «Ayuda y soporte» aparecía en el menú, aunque esa sección la gestiona el superadministrador;
- el horario de atención era un texto libre;
- la tabla de tallas era una sola lista de campos siempre editables.

## What Changes
- **Ayuda y soporte:**
  - El menú y la ruta `/support` son solo del superadministrador.
  - Las consultas de la Admin API `supportFaqs` y `supportContact` pasan a `SuperAdmin`.
  - La tienda sigue publicando las preguntas y los contactos.
- **Horario de atención (`workshop-schedule.ts`, módulo puro):**
  - días de inicio y fin con horas de apertura y cierre;
  - sábado y domingo cuando quedan fuera del rango;
  - feriados.
  - El servidor guarda las reglas en `workshop_storefront.scheduleRules` (migración `1791779000000`) y arma el texto de `schedule`, una línea por grupo. La tienda lo muestra por líneas.
  - Los horarios en texto libre se conservan hasta que el taller los pasa al selector.
- **Tabla de tallas:**
  - bloques Pequeño (20–26), Mediano (27–36) y Grande (37–45), en dos columnas;
  - las medidas se ven como texto y se editan con el botón «Editar» de cada bloque, donde también se agregan o quitan tallas.
  - Un número escrito en otro bloque se rechaza antes de guardar.
  - Las reglas del servidor no cambian.

## Impact
- **Migración nueva:** columna `scheduleRules`, nullable.
- **Mensaje a talleres rechazados o suspendidos:** ahora los envía a «Ayuda y soporte» de la tienda.
