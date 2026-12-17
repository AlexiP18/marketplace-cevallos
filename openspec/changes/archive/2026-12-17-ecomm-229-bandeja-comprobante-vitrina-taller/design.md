## Context

ECOMM-229 adapta cinco componentes de 21st.dev y devl.dev («Upload Tray», «Empty Bag», «Bell Quiet», «Unplugged» y «Product Hover Showcase») a la tienda, sin dependencias nuevas.

## Decisions

- El comprobante conserva `proofFilePlan` (`proof-rules.mjs`): la bandeja solo cambia la presentación. El avance de lectura sale de `FileReader.onprogress`; la compresión se muestra con un barrido, sin porcentaje inventado.
- Mientras comprime, el botón «búscalo en tu equipo» sigue activo con `aria-busy`; cargar no se presenta como deshabilitado.
- La lista de la bandeja fija su columna con `minmax(0,1fr)`: un nombre de archivo largo no ensancha la zona en 382 px.
- El aviso sin conexión escucha `offline` y `online` y confirma con una petición `HEAD` a `/favicon.ico` antes de anunciar «Conectado». La chispa del enchufe aparece una vez; ninguna animación se repite sin fin.
- La vitrina pide hasta 24 modelos del taller desde la caché del servidor (`'use cache'`, etiqueta `workshop-<slug>`); el navegador los baraja y muestra 6. Con menos de 2 modelos con foto no se muestra. Las miniaturas son pestañas con índice móvil, flechas, Inicio y Fin.
- `lib/shuffle.ts` reúne el barajado de la rueda del inicio (ECOMM-227) y de la vitrina.

## Risks / Trade-offs

- Las ilustraciones son SVG propios inspirados en los originales; no copian sus dibujos.
- El aviso sin conexión cubre la esquina inferior derecha en escritorio y el ancho de la pantalla en el celular mientras no hay red.
