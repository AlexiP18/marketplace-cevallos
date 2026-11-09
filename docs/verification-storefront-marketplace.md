# Verificación del marketplace de calzado — ECOMM-48

Cambio OpenSpec: [ecomm-48-footwear-marketplace](../openspec/changes/archive/2026-11-09-ecomm-48-footwear-marketplace/proposal.md). MR existente: [!4](https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/4). El alcance es implementación y revisión; la entrega en boxd corresponde al pipeline de main después de integrar el MR.

## Procedencia y datos

Se consultó devtools_graph y se aplicaron Impeccable, los componentes shadcn/Base UI existentes, Motion y dos sonidos soundcn con activación voluntaria. Selección, licencias y fuentes en [frontend-tool-selection.md](frontend-tool-selection.md).

La verificación local usa el catálogo y los perfiles públicos existentes, sin inventar stock o realizar cobros. Se mantiene el backend como autoridad de precios, reservas y pago. Las comprobaciones de interfaz no modifican usuarios ni la configuración de los vendedores.

## Comprobaciones automáticas

- `npm test -w storefront`: 30 pruebas correctas, incluidas las fronteras de módulos, equivalencia de claves es/en/de, favoritos inválidos, duplicados y límite de persistencia.
- `npm run lint -w storefront`: sin errores ni advertencias.
- `npm run check-types -w storefront`: correcto.
- `npm run upgrade:validate -w storefront`: correcto; procedencia del starter disponible en un checkout limpio.
- `npm run spec:validate`: correcto en cambios activos, specs y archivo.
- `npm run build -w storefront -- --webpack`: compilación de producción y TypeScript correctos.
- Detector manual de Impeccable: una ejecución sobre los TSX/CSS cambiados, sin hallazgos (`[]`).

## Revisión de navegador

La compilación de producción terminó correctamente. La revisión de interacción usa la aplicación compilada; el inicio del servidor de desarrollo mostró compilaciones lentas en este equipo compartido. En modo producción Next bloquea optimizar imágenes cuyo origen es localhost. Para las capturas locales se carga el archivo original de la misma API directamente en los elementos img, sin modificar componentes, geometría ni datos comerciales. Se conserva esa protección. La API pública de boxd devuelve imágenes HTTPS públicas y el asset comprobado responde 200. Comprobaciones de navegación:

- Ruta inicial `/` → `/es`; idioma del documento correcto. Cambio es → de → en conservando `q=Samba`.
- Categorías y talleres públicos reales, búsqueda Samba con un resultado y filtro por talla seleccionable.
- Favoritos persistentes tras recargar; panel con selección, cierre con Escape y retorno de foco. JSON inválido, enlaces externos y duplicados cubiertos por pruebas.
- Selección mediante etiquetas y teclado de una variante real (Aero, talla 24, Negro / Blanco, Cuero, PVC); agregado correcto al carrito a $33,00, precio del servidor. Se retiró el par al finalizar y quedó el carrito vacío. La misma selección con talla 21 muestra Agotado y bloquea el botón.
- Checkout de invitado: pasos siguientes desactivados; envío del formulario vacío produce tres errores en español. Ninguna confirmación de pedido, reserva de pago o cobro.
- Audio inicialmente apagado; instrumentación del navegador observó cero contextos antes de activar y uno tras activar. Desactivado otra vez al finalizar. No se confirma audición en hardware físico.
- Interacciones y capturas en 390, 910 y 1440 px; revisión visual independiente completada en los cuatro puntos señalados. Las capturas locales en `apps/storefront/.impeccable/review/` se excluyen del repositorio; la documentación de diseño registra el resultado estable.

## Límites

No se ejecutan pruebas de carga, cobros, confirmaciones de pedidos ni ajustes de inventario. La prueba táctil y de audio en un teléfono físico, y la galería con múltiples fotos del catálogo, requieren esos dispositivos/datos. El despliegue no se declara realizado por haber publicado el MR.

## Correcciones de la revisión independiente

El primer veredicto fue `fix`, con cuatro hallazgos: promesa de protección sin condiciones, distribución de dos productos, tarjetas anidadas y escala del producto destacado. Se aplicó un lote: textos factuales en es/en/de; rejilla equilibrada para oferta corta y controles de carrusel solo si hay desplazamiento; una tarjeta por ficha/filtros, conservando el título también en colecciones; y un primer recorte CSS del margen vacío en la foto destacada. Se recompiló y se enviarán las recapturas al mismo revisor para puntuar únicamente esos cuatro cambios.

El primer pase de correcciones puntuó tres puntos resueltos y el encuadre parcialmente resuelto: CSS cover cortaba el zapato. El segundo lote cambia solo ese punto: derivado nativo de AssetServer (960×640, crop por entropía) y contain en todos los anchos. El derivado real respondió 200 y sus dimensiones se comprobaron; la imagen original permanece intacta. La nueva compilación de producción y su TypeScript pasan.

El segundo veredicto fue `ship`: el revisor puntuó los cuatro hallazgos como resueltos, incluidos zapato completo y escala suficiente en 1440/910/390 px. Este veredicto se limita a esos puntos; no se presenta como una nueva auditoría integral. Informes locales en `.impeccable/review/finish-review.md`, `verdict-1.md` y `verdict-2.md`.

## Documentación y publicación

Se crearon y validaron `apps/storefront/DESIGN.md` y `.impeccable/design.json`: tokens YAML/JSON, esquema v2, referencias y componentes. El cambio se conserva en la rama `feat/ecomm-48-storefront`, MR !4 y ECOMM-48 para revisión. Se archiva y sincroniza el delta OpenSpec de la capacidad `storefront-shopping`. La integración y el recibo de entrega en boxd quedan fuera de esta publicación para revisión.
