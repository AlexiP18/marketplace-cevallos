## Why
ECOMM-142: https://linear.app/joel-penaloza/issue/ECOMM-142

En Etiquetas → Diseñar e imprimir:
- un área seleccionada solo se podía editar o quitar desde el panel derecho;
- las variables eran una sola fila, sin los datos del negocio ni QR de enlaces;
- el código de barras no se veía en el lienzo;
- la vista previa tardaba mucho y no mostraba su avance.

## What Changes
- **Variables (`shared/label-fields.ts`):** pestañas «Mi negocio», «Producto», «Códigos» y «General».
  - Mi negocio: logo, nombre, página web, celular, correo y QR de Instagram, Facebook y TikTok.
  - Códigos: QR de un enlace libre (solo https), QR de la página del taller, código de barras, texto de barras y QR de alistamiento.
  - General: texto, imagen e ícono (dibujado como PNG).
  - Los datos del negocio llegan por `LabelBusinessLogo.business` (`labelBusiness`). La URL de la tienda se configura en `LabelingPlugin.init({ storefrontUrl })`.
- **Editor:** «Editar área» y «Eliminar área» junto a «Guardar plantilla» cuando hay un área seleccionada.
- **Código de barras:** el SVG de bwip-js lleva ancho y alto; sin ellos el navegador lo cargaba sin tamaño.
- **PDF más rápido:**
  - `renderLabelBase` dibuja la etiqueta de cada variante una vez y devuelve dónde va el QR de alistamiento. Solo ese QR cambia por par, y se pone encima con pdfkit.
  - Las imágenes repetidas se incrustan una vez (`openImage`). Las fotos se reducen a 800 px y se guardan en caché.
  - Los códigos de un lote se emiten en una inserción (`issueMany`).
  - Con 200 etiquetas se pasa de unos 32 s a 5 s.
- **Barra de progreso:** el Worker informa el avance (`job.updateProgress`); `marketplaceFileJob.progress` lo expone; la vista previa muestra una barra.
- **Validación:** el servidor rechaza variables desconocidas y QR de enlace sin https.

## Impact
- **API:** solo agrega campos (`progress`, `business`). Las plantillas guardadas siguen funcionando.
