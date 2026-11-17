## Billeteras declaradas frente a billeteras configuradas
- `paymentModalities.billeterasDigitales` (registro y edición) indica qué billeteras dice aceptar el taller.
- `digitalWallets` (en «Cobros», ECOMM-84) guarda el QR o el enlace con el que se cobra.
- El checkout y la reserva siguen usando solo las billeteras configuradas: declarar DeUna no muestra un pago imposible al comprador.
- La columna es `simple-json`. Los perfiles anteriores no tienen la clave, y `PaymentModalitiesResolver` la expone como `[]` en las dos APIs, así que no hace falta migración.
- `hasPaymentModality` reemplaza a `Object.values(...).some(Boolean)`, donde una lista vacía contaba como verdadera.

## Institución
- `financialInstitutionNames` (pública, sin sesión, ECOMM-92) ordena:
  1. bancos;
  2. cooperativas del segmento 1;
  3. el resto.

  Lee el tipo y el RUC solo para ordenar; la respuesta sigue siendo nombres.
- La lista del segmento 1 se movió de `dashboard/` a `multivendor/` para que la usen el servidor y el dashboard.
- **Tienda:** `getFinancialInstitutionNames` (`'use cache'`, horas, etiqueta `financial-institutions`) se carga en el servidor de la página y llega al selector como prop.
- **Selector:** el `Combobox` de base-ui con `limit` 60 y un filtro propio (todas las palabras, sin diacríticos).
- **Servidor:**
  - `resolveActiveInstitutionName` compara sin mayúsculas ni espacios de relleno y devuelve el nombre del catálogo, para que el `InstitutionPicker` del dashboard lo reconozca;
  - la edición lo usa cuando cambia la institución.

## Redes sociales
- **Regla:** en un campo de red, «@x», o un texto sin «/» que no sea el dominio de la red, es el usuario:
  - Instagram: hasta 30 caracteres `[a-z0-9._]`;
  - Facebook: de 2 a 50 caracteres `[a-z0-9.-]`;
  - TikTok: de 2 a 24 caracteres `[a-z0-9._]`.
- **Enlaces:** cualquier otro valor es un enlace; sin esquema se le antepone `https://`. Debe ser `http(s)`, sin credenciales, y del dominio de su red (Facebook también acepta fb.com y fb.me). El sitio web admite cualquier dominio.
- **Implementación:**
  - el servidor normaliza y guarda el enlace completo, que la tienda usa como `href`;
  - la tienda repite la regla como vista previa;
  - una prueba compara ambas con los mismos casos;
  - el alta del dashboard reutiliza el módulo del servidor y sus campos dejan de ser `type="url"`.
- Los enlaces existentes (local) ya son completos y del dominio de su red.

## Navegación del formulario
- `nextStep` es asíncrono. React reutilizaba el mismo `<button>` y su tipo cambiaba a `submit` antes de terminar el clic. Con claves distintas son dos elementos, y el clic queda en el botón retirado.
- `handleFormSubmit` evita registrar antes del paso 4, por ejemplo con Enter.
- `onInvalid` vuelve al primer paso con errores.

## Fuera de alcance
- No se pide el QR ni el enlace de la billetera en el registro: subir imágenes sin sesión abre otra superficie y «Cobros» ya lo resuelve tras la aprobación.
