---
type: minor
areas:
  - collections
  - search
  - seller
  - authentication
  - cart
  - shopping
  - site
---

## Intent

ECOMM-245: otro diseño para los encabezados de categoría, catálogo y talleres y para las páginas de acceso, y arreglos de uso en el celular.
- Categorías y catálogo: una percha. El nombre y un zapato real por estilo se apoyan en la misma línea; cada zapato lleva a su estilo, con su nombre y su cantidad. Las cifras van en una oración. Una subcategoría muestra la percha de su categoría con el estilo actual marcado.
- Talleres: el plano real del centro de Cevallos, con las calles que tienen talleres resaltadas.
- «Ingresar», «Olvidé mi contraseña» y «Restablecer contraseña»: la etiqueta de una caja de zapatos; en pantallas anchas, «Ingresar» va entre cajas con modelos reales.
- Celular: campos, listas y botones de 44 px con pantalla táctil; enlaces de 24 px o más; textos de 12 px o más; carrito con la foto al lado del nombre; carrito lateral sin fotos recortadas; panel «Elegir talla» debajo del encabezado; «WhatsApp» corto en tarjetas angostas; pestañas de la cuenta con la actual a la vista; fotos que no cargan con un ícono.
- Salen `PageHero` (`components/page-hero.tsx`) y la galería que se expande (`components/ui/fluid-expanding-grid.tsx`, `fluid-grid-layout.ts`).

## Invariants

- La foto de cada zapato se mide en el servidor (`getShoePhoto`, `features/products/shoe-photos.ts`) con una copia de 320 px pedida a la API de archivos o a Cloudinary. Si no se puede medir se muestra completa; si no carga, el modelo no entra en la percha, la rueda del inicio ni la vitrina del taller. La medida se guarda; una falla, solo unos minutos.
- El plano (`features/seller/workshops/cevallos-map.ts`) es un archivo generado con `node scripts/cevallos-map.mjs [osm.json]` y no consulta otros servidores al mostrarse. Una calle se resalta solo por talleres que muestran su dirección.
- Los formularios de acceso y el registro se envían por POST con la acción del servidor aunque la página no haya cargado, y nunca ponen la contraseña en la dirección. Con JavaScript, `useKeepTypedValues` (`lib/use-keep-typed-values.ts`) conserva lo escrito o autocompletado antes de cargar. Mientras se envían, los campos quedan de solo lectura, no desactivados.
- Un envío anterior a la carga llega sin la cabecera `Next-Action`. Con `cacheComponents`, Next.js responde a ese POST solo con las partes dinámicas y el navegador muestra una página en blanco; por eso, en ese caso, la acción redirige a la misma página con `?error=<código>` (o `?sent=1` en «Olvidé mi contraseña»). La dirección nunca lleva lo escrito, y la página solo muestra códigos de su lista (`EARLY_ERRORS`).
- El carrito del encabezado no muestra una cifra hasta recibir el carrito.

## Integration guidance

- Componentes nuevos: `RackBand`, `BandTitle`, `BandTrail` y `RackBandSkeleton` (`features/collections/rack-band.tsx`); `CevallosPlan` (`features/seller/workshops/cevallos-plan.tsx`); `Stockroom` y los bloques de `features/authentication/box-label.tsx`; `ScrollToCurrent` (`components/ui/scroll-to-current.tsx`); `ShoePhoto` (`features/products/shoe-photo.tsx`).
- Módulos puros con pruebas: `features/collections/rack.ts`, `features/products/shoe-box.ts`, `features/seller/workshops/workshop-streets.ts`.
- `PopoverContent` acepta `collisionPadding`. `ProductImage` deja el ícono de reemplazo oculto para lectores de pantalla cuando `alt` está vacío.
- Dependencia directa nueva: `sharp`, la misma versión que ya instala Next.
- Acceso: `features/authentication/early-submit.ts` (`sentBeforeLoad`, `formError`, `backTo`, solo en el servidor) y `features/authentication/early-errors.ts` (`EARLY_ERRORS`, `earlyError`, puro). Una acción de acceso nueva devuelve sus errores con `formError(página, código, mensaje)` y agrega el código a la lista de su página. `ResetPasswordForm` recibe `token` en lugar de `searchParams`; los cuatro formularios aceptan `initialError`, y `ForgotPasswordForm` también `sent`. «Olvidé mi contraseña» lee la dirección dentro de `Suspense`.
- Claves nuevas:
  - `Collection.hero`: `styles`, `facts`, `factsOneSize` y `factsPlain`;
  - `Search`: `heroCategories`, `heroCount`, `heroFacts`, `heroHome` y `heroSearch`;
  - `Workshops.hero`: `facts`, `factsWorkshops`, `how`, `streets`, `map`, `mapEmpty`, `station` y `osm`;
  - `Workshops`: `askWhatsappShort` y `quoteWhatsappShort`.
- Claves que salen:
  - `Collection.hero`: `eyebrow`, `models`, `sizes`, `from`, `explore`, `taglines`, `gallery`, `expand` y `view`;
  - `Search`: `heroDescription`, `heroExplore`, `heroEyebrow`, `heroModels`, `heroResultsDescription` y `heroWorkshops`;
  - `Workshops.hero`: `eyebrow`, `description`, `workshops`, `models`, `logos`, `sellTitle`, `sellBody`, `benefits`, `expand` y `view`;
  - `Auth`: `noAccount`, `welcomeBack`, `enterCredentials` y las seis `feature*`.
- Textos cambiados: `Collection.hero.empty`, `Collection.hero.emptyCta`, `Search.heroClear`, `Search.heroTitle` y `Home.categoriesDescription` (ya no pide pasar el cursor).

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- En el navegador, a 320, 390, 594, 669 y 951 px y en modo oscuro: una categoría, una subcategoría, `/search`, `/workshops`, `/sign-in`, `/forgot-password`, `/cart` con pares y el detalle de un pedido.
- En «Ingresar» con la red lenta: escribir antes de que cargue la página y pulsar «Ingresar»; la dirección no debe tener la contraseña. Con una contraseña incorrecta, en el build de producción, la página vuelve completa con el mensaje y `?error=invalidCredentials`.
