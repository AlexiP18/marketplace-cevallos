## Implementación
- [x] 1.1 Color de la variante sin lista fija (hasta 60 caracteres, hasta 3 colores).
- [x] 1.2 Combinaciones de color: copiar el tono y rangos de talla por combinación.
- [x] 1.3 Gestionar variantes: elección por rango, celdas que no aplican, filtros y columna fija.
- [x] 1.4 Envíos: servicio en lista, teléfono fijo, celular y WhatsApp con máscara y validación en el servidor; migración `1791780800000-shipping-carrier-contacts`.
- [x] 1.5 Envíos: tarifas con contadores y entrega en lista; calculadora del superadministrador por peso con origen en Tungurahua; sin «Entrega propia» para el superadministrador; búsqueda por nombre.
- [x] 1.6 Perspectivas: la regla CSS de tarjetas vacías no se aplica a sus bloques.
- [x] 1.7 Etiquetas: medida del lienzo sin depender de las barras de desplazamiento.

## Verificación
- [x] 2.1 Servidor: 604/604 pruebas unitarias; tipos del servidor y del dashboard; `test:architecture`, `test:dashboard`, `test:deployment`.
- [x] 2.2 Tienda: tipos, lint y 277/277 pruebas.
- [x] 2.3 Integración `test:community-dispatch` (aplica la migración en una base aislada).
- [x] 2.4 Navegador (Chromium, servidor aislado con copia de la base): crear 6 variantes con «Aqua Marina», rangos por combinación, copiar tono, filtros, columna fija, editor de operadora, calculadora, búsqueda, Perspectivas y zoom de Etiquetas; 390 px sin desborde.
- [x] 2.5 Migración en la copia: `down()` y `up()` de nuevo; un celular con +593 pasa a «celular».
- **Pendiente (2.6):** Modo oscuro.
- **Pendiente (2.7):** Cobros: la falla reportada no se reprodujo con el código de ECOMM-199; falta el entorno y la cuenta donde ocurrió.
- **Pendiente (2.8):** Punto truncado del superadministrador («El superadmin no debería visualizar las …»): falta el texto completo.
