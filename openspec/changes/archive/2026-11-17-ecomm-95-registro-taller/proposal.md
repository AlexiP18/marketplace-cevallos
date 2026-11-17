## Why
ECOMM-95: https://linear.app/joel-penaloza/issue/ECOMM-95

En el registro público de talleres (`/seller-registration`) se pidió:
- «Institución financiera» como selector con buscador de las entidades del sistema;
- DeUna y Peigo como modalidades de pago;
- nombre y cédula o RUC del titular en la cuenta secundaria;
- arreglar las redes sociales: el ejemplo sugiere «@tutienda», pero al guardar se exigía un enlace.

Situación encontrada:
- **Institución:** texto libre prellenado con «Banco Pichincha», que no está en el catálogo («BANCO PICHINCHA C.A.»). El servidor no la validaba en el registro.
- **Redes sociales:** el servidor solo aceptaba enlaces `http(s)://`. El ejemplo de Facebook, `facebook.com/tutienda`, también fallaba. El paso 1 no validaba las redes ni el WhatsApp, así que el error aparecía al final, como error del servidor.
- **Cuenta secundaria:** marcada e incompleta, se descartaba sin avisar.
- **Envío prematuro (defecto previo):** al pasar del paso 3 al 4, React reutilizaba el botón «Siguiente» como «Completar registro» y el formulario se enviaba, mostrando todos los errores del paso 4 antes de llenarlo.

## What Changes
- **Institución:**
  - selector con buscador (sin tildes ni mayúsculas, todas las palabras) de las instituciones activas: bancos, luego cooperativas del segmento 1 y el resto;
  - el servidor exige una institución activa en el registro y la edición, y guarda el nombre del catálogo.
- **Billeteras:**
  - «Billeteras digitales» con DeUna y Peigo como modalidades declaradas (`paymentModalities.billeterasDigitales`), que cuentan para «al menos una modalidad»;
  - el cobro sigue requiriendo el QR o el enlace configurado en «Cobros»;
  - el dashboard muestra y edita las billeteras declaradas.
- **Cuenta secundaria:** pide titular y cédula o RUC válida, igual que la principal, y siempre se envía.
- **Redes sociales:**
  - aceptan el usuario («@tutienda», «tutienda») o el enlace con o sin https de su red, y el servidor guarda el enlace completo;
  - el paso 1 las valida, y al enviar con errores el formulario vuelve al paso del error.
- **Navegación del formulario:**
  - «Siguiente» y «Completar registro» son botones distintos;
  - Enter antes del paso 4 avanza de paso en lugar de registrar.
- **Texto del encabezado:** dejaba de mencionar Payphone (retirado en ECOMM-84).

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: validación de enlaces, billeteras declaradas y cuenta secundaria.
- `financial-institutions`: institución en el registro público.

## Impact
- **Servidor (multivendor):**
  - `social-links.ts`, `digital-wallets.ts` (`declaredWallets`, `isDigitalWalletCode`) y `types.ts` (`hasPaymentModality`);
  - `segment-one-cooperatives.ts`, movido desde `dashboard/`;
  - `seller-registration.service.ts` (`resolveActiveInstitutionName`, `normalizePaymentModalities`, `normalizeSocialLinks`) y `seller-profile.service.ts`;
  - GraphQL `PaymentModalities.billeterasDigitales` con `PaymentModalitiesResolver`;
  - dashboard: alta, edición y detalle.
- **Tienda (seller):**
  - `registration/{institution-combobox.tsx,institution-search.ts,institutions.ts,social-links.ts,schema.ts}`;
  - pasos de negocio y pagos, formulario, resumen y mensajes es/en/de.
- **Sin migración:** los perfiles anteriores leen `billeterasDigitales` como `[]`.
