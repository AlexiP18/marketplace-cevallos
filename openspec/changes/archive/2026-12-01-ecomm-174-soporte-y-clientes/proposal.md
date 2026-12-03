## Why
ECOMM-174: https://linear.app/joel-penaloza/issue/ECOMM-174

- Teléfono y WhatsApp de soporte no tenían la máscara de los demás celulares.
- El horario era un texto libre.
- En «Clientes», los recientes no salían primero.

## What Changes
- **Soporte:**
  - `maskSupportPhone`: 10 dígitos para un celular y 9 para un fijo;
  - el horario se elige con días y horas de una lista (`formatSupportHours` y `parseSupportHours`);
  - el servidor rechaza los horarios que no siguen ese formato.
- **Clientes:** `CustomerListOrderInterceptor` ordena por `createdAt DESC` cuando no se pide otro orden.

## Impact
- **Contratos:** sin campos nuevos.
- **Sin migraciones.**
