## Why
ECOMM-150: https://linear.app/joel-penaloza/issue/ECOMM-150

- Multivendedor → Envíos era una página larga.
- La calculadora pedía el cantón de destino como texto libre.
- La entrega propia solo tenía tarifas por zona, sin decir a qué destinos llega el taller.
- El turno comunitario era un bloque aparte y se elegía al azar, así que no se sabía quién iba después.

## What Changes
- **Pestañas:**
  - Calculadora: tu origen y peso por par, más la calculadora con origen y destino por provincia y cantón (los cantones según la provincia, de la lista de direcciones del checkout) y la tabla de costos referenciales por provincia;
  - Operadoras courier;
  - Cooperativas de bus: el almacén elige cuáles usa;
  - Entrega propia.
- **Entrega propia:**
  - el almacén define provincias o cantones con su costo o «Gratis» (`saveOwnDeliveryCoverage`, `shipping_carrier.coverage`, migración `1791779600000`);
  - en el checkout solo se ofrece en esos destinos, y el cantón exacto manda sobre la provincia entera (`coverageMatch`);
  - sin destinos definidos, sigue la tarifa por zona.
- **Envío comunitario:**
  - el interruptor del encabezado muestra el badge «Siguiente turno: …» y un icono de información con la explicación al pasar el cursor;
  - se quita el bloque de turnos;
  - la rotación toma al primer almacén adscrito sin turno en el ciclo (`nextInRotation`), ya no al azar.
- **Mensajes:** los de la página son flotantes (ECOMM-148).
- **Contrato compartido:** `shipping/ecuador-places.ts` usa `marketplace/ecuador-regions.ts`, un módulo de datos puro.

## Impact
- **Esquema:** una columna nueva y nullable.
- **Checkout:** sin cobertura definida, no cambia lo que se cobra.
