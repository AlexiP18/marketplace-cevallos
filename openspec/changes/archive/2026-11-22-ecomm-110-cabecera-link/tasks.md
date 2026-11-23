## Implementation
- [x] 1.1 `alternateLinks: false` y `alternates.languages` en la portada.
- [x] 1.2 Prueba y checks de la tienda.
- [x] 1.3 MR (el despliegue y la verificación de `/es` quedan en ECOMM-110 tras el merge).

## Evidence
- **Producción, 22/11:**
  - `/es` → 502, y desde dentro, el puerto 3001 → 200;
  - nginx: 75 «upstream sent too big header» desde las 01:09;
  - `Link` de 21 428 bytes con 293 entradas, de las que 288 son las 4 `hreflang` repetidas 72 veces;
  - `.meta` con duplicados: colección 16, pedidos 7.
- **Tienda:** 132 pruebas; `check-types` y lint, correctos.
- **Revisión de la MR:** la portada declara `x-default` (la raíz), igual que la cabecera que se quitó, y su canónica lleva el idioma, como en productos y colecciones. Tienda: 133 pruebas y `check-types` correctos.
