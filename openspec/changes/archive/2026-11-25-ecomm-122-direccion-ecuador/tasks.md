## Implementation
- [x] 1.1 Migración: provincias de Ecuador como `Province` y Ecuador como único país habilitado.
- [x] 1.2 Cantones por provincia y consulta pública `ecuadorProvinces`.
- [x] 1.3 Campos de dirección compartidos: provincia, ciudad y país fijo.
- [x] 1.4 Modal de dirección con cabecera y pie fijos.
- [x] 1.5 Pruebas, tipos, ESLint, arquitectura y compilación del servidor.
- [x] 1.6 Comprobación en el navegador.

## Evidence
- **Base local:**
  - la migración `EcuadorProvinces1791778400000` corrió;
  - `ecuadorProvinces` devuelve 24 provincias y 221 cantones;
  - `availableCountries` devuelve solo `EC`;
  - Tungurahua lista Ambato, Baños de Agua Santa, Cevallos, Mocha, Patate, Quero, San Pedro de Pelileo, Santiago de Píllaro y Tisaleo.
- **Navegador** (cliente local de prueba `cliente.prueba122@calzarte.test`, un par de «Samba» en el carrito):
  - el modal «Agregar dirección de envío» abre con la cabecera (ícono, título y ×) y el pie («Los campos con * son obligatorios…», Cancelar y Guardar dirección) fijos;
  - provincia y ciudad aparecen lado a lado, y Ecuador con candado;
  - al guardar, la dirección queda como «Cevallos, Tungurahua, Ecuador», seleccionada; en la base es `city=Cevallos`, `province=Tungurahua`, país `EC`.
- **Pruebas:**
  - `apps/server/test/ecuador-provinces.test.cjs` (3) y `modular-architecture` en verde;
  - `apps/storefront/tests/checkout/ecuador-address.test.mjs` (3) y tienda completa: 154 en verde.
- **Tipos y compilación:** `tsc` y ESLint de la tienda sin errores, y `npm run build -w server` correcta.
- **Nota:** el navegador de la terminal fuerza `appearance: base-select` en los `<select>` y dibuja una flecha extra. Chrome aplica `appearance-none` del componente `NativeSelect`.
