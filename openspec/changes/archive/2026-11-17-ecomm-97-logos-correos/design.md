## Formato
- **PNG en lugar de SVG:** Gmail, Outlook y la mayoría de clientes no muestran SVG.
- **Doble resolución:** el encabezado es de 400×152 y se muestra a 200×76; el isotipo es de 83×96 y se muestra a 42×48. `width` y `height` explícitos evitan saltos al cargar.
- **Caja blanca incluida en el PNG:** el logo es oscuro sobre transparente y la franja del correo es azul oscuro. Así se ve igual en clientes que ignoran `border-radius` (Outlook) o que oscurecen fondos en modo oscuro.

## Alojamiento
- **Imágenes alojadas en lugar de adjuntas (`cid:`):** las sirve la tienda pública, que es de donde vienen los logos. No pesan en cada correo y no aparecen como adjuntos.
- **URL absoluta:** se construye con `STOREFRONT_URL`, igual que los enlaces de los correos. En local apunta a `http://localhost:3001` y se ve en Mailpit.
- **Script reproducible:** `scripts/email-logos.mjs` usa `sharp`, que ya instala Vendure.

## Imágenes bloqueadas
- El texto alternativo del logo es «CalzArte», en blanco, con la fuente del encabezado. El enlace no se subraya.
- El texto largo «CalzArte — GAD Cevallos HUB» se partía en 200 px y se superponía.
