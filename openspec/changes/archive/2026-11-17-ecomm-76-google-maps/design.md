## Datos
`googleMaps` va dentro de `socialLinks`, que ya es un JSON del perfil y se fusiona al actualizar. Por eso no hace falta migración, y la Shop API lo expone por `PublicSellerProfile.socialLinks`.

## Validación
- `isGoogleMapsUrl` exige:
  - `https`, sin usuario, contraseña ni puerto, y hasta 500 caracteres;
  - un dominio de la lista: `maps.google.com`, `maps.google.com.ec`, `maps.app.goo.gl`, `google.com`/`www.google.com`/`google.com.ec` solo con ruta `/maps…`, o `goo.gl/maps…`.
- La tienda repite la regla en `safeGoogleMapsUrl` antes de crear el enlace.

## Logo en «Mi almacén»
`SellerProfileService.update` buscaba el logo con `AssetService.findOne` en el canal activo. Los logos subidos en el registro quedan en el canal por defecto: el de Nike (asset 73) solo está en el canal 1, y el almacén está en el 6. Por eso cualquier guardado desde «Mi almacén» fallaba con «Selecciona una imagen válida para el logo». Ahora se valida solo si el id cambia; la foto del administrador ya funcionaba así.

## Tipos del dashboard
El formulario usa el documento tipado `sellerProfileDetailDocument`. `graphql-env.d.ts` se regeneró con `npm run build:dashboard` y ahora refleja el esquema Admin actual, incluidos los tipos de ECOMM-68 y ECOMM-73, que antes se usaban con consultas sin tipos.
