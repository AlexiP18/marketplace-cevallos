# Herramientas del baúl aplicadas al marketplace (ECOMM-48)

Se consultó `devtools_graph.query_graph` antes de implementar el rediseño. El resultado llevó a `wiki/mocs/moc-frontend-ui.md` del baúl `/home/joelpp/Escritorio/devtools-kit`, conectado a 15 notas. El grafo actual indexa los mapas temáticos; las fichas individuales se leyeron siguiendo sus enlaces en `wiki/resources/tools`. No se modificó el baúl.

## Ficha recomendada: Impeccable

| Campo | Selección |
| --- | --- |
| Ficha local | `wiki/resources/tools/impeccable.md` |
| Fuente verificada | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| Versión consultada | Skill 4.8.1, commit `4b6b80f9c21cac9376deadaa2ef4924f341b8b4d` |
| Resuelve | Jerarquía comercial, navegación, contraste, estados, accesibilidad y revisión visual |
| Aplicación | Contexto del producto, brief de la tienda, interfaz de compra y revisión final documentada |
| Integración | Procedimiento de diseño; no añade dependencias al bundle de la tienda |

La referencia funcional del usuario es un marketplace conocido, centrado en calzado. El comprador debe poder encontrar un par, comparar opciones y comprar. Se aplica el modo **Operate**: búsqueda siempre visible, categorías reales, precio legible, opciones antes de agregar al carrito y estados claros. Los documentos `apps/storefront/PRODUCT.md` y `.impeccable/surfaces/src-site-home-page-tsx.md` recogen el contexto y la dirección. `DESIGN.md` y `.impeccable/design.json` registran el resultado revisado.

## Complementos utilizados

| Herramienta | Uso real en el código |
| --- | --- |
| [shadcn/ui](https://ui.shadcn.com/docs/components/base/button) + Base UI | Componentes ya instalados: botones, menú de idioma/tema, panel de favoritos y diálogos accesibles. Se conservan Escape y gestión de foco. |
| [Motion](https://motion.dev/docs/react-accessibility) | Ya instalado. Un gesto breve en el corazón de favoritos y transiciones de la galería; `MotionConfig` y `useReducedMotion` respetan movimiento reducido. |
| [soundcn](https://github.com/kapishdima/soundcn) | Motor Web Audio y dos recursos locales adaptados del commit `7cbfbb3f56e8548b81fb26410bdcea657447d087`. Código MIT, sonidos Kenney CC0. Apagados inicialmente; activación voluntaria y fallo de audio sin bloquear la compra. |
| Embla | Carruseles existentes sin reproducción automática; conserva gesto táctil y botones de navegación. |
| Lucide | Iconos existentes, con nombres accesibles y decoración oculta cuando hay texto. |

Se consultaron también UX UI Agent Skills, UI Maxxing, AI Design Skills, Howler, React Bits y Magic UI. No se añadieron motores de sonido, bibliotecas de efectos o bloques de marketing adicionales: el stack instalado y los dos recursos seleccionados cubren el trabajo solicitado. No se añadieron dependencias en esta ampliación.

## Producto y límites

- Español inicial confirmado por el usuario; inglés y alemán permanecen disponibles mediante rutas y selector. Se mantienen las búsquedas y filtros al cambiar de idioma.
- Los modelos, fotos, precios, categorías y talleres proceden de la API existente. No se inventan descuentos, ventas, reseñas, plazos ni atribuciones producto-vendedor.
- Los favoritos guardan como máximo 30 referencias (id, nombre, slug) en este navegador, con validación al leer almacenamiento. No sincronizan cuentas ni conservan precios o stock.
- Las reglas comerciales, reservas y pagos siguen en Vendure. El rediseño no modifica inventario ni confirma pagos.
- El destacado reutiliza el recorte por entropía del AssetServer de Vendure (960×640) y se muestra con contain, sin doble optimización de Next. El encuadre de la imagen actual se comprueba en tres anchos. No se crean fotografías nuevas ni se duplican imágenes del catálogo en el repositorio. Las capturas de QA son evidencia, no assets publicados.
- Los datos públicos de los talleres usan la extensión `activeSellerProfiles`. Su contrato está tipado en el dominio seller porque la introspección base del starter no incluye el plugin multivendedor.
- La ficha `.vendure/storefront.json` existente se conserva como procedencia del starter v1.0.0; el commit upstream sigue desconocido (`null`). Se versiona este metadato para que la validación no dependa de un archivo local ignorado; los datos de ejecución siguen excluidos.
