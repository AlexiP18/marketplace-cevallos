// Logos de los correos (ECOMM-97): PNG a doble resolución generados desde los SVG de la tienda, porque Gmail y
// Outlook no muestran SVG. La tienda los publica en /brand/email/. Volver a ejecutar si cambian los logos:
//   node apps/server/scripts/email-logos.mjs
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../../storefront/public/brand');
const output = path.join(root, 'email');
mkdirSync(output, { recursive: true });

// Encabezado: logo horizontal dentro de una caja blanca redondeada (como en la barra de la tienda), 400×152 px,
// que el correo muestra a 200×76.
const header = { width: 400, height: 152, radius: 20, logoWidth: 344 };
const logo = await sharp(path.join(root, 'calzarte-horizontal.svg'), { density: 300 }).resize({ width: header.logoWidth }).png().toBuffer();
const logoMeta = await sharp(logo).metadata();
const box = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${header.width}" height="${header.height}"><rect width="100%" height="100%" rx="${header.radius}" fill="#FFFFFF"/></svg>`);
await sharp(box)
    .composite([{ input: logo, left: Math.round((header.width - logoMeta.width) / 2), top: Math.round((header.height - logoMeta.height) / 2) }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(output, 'calzarte-header.png'));

// Pie: isotipo (caja) sin fondo, 96 px de alto, que el correo muestra a 48.
await sharp(path.join(root, 'calzarte-box.svg'), { density: 300 })
    .resize({ height: 96 })
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(output, 'calzarte-icon.png'));

for (const name of ['calzarte-header.png', 'calzarte-icon.png']) {
    const meta = await sharp(path.join(output, name)).metadata();
    console.log(name, `${meta.width}×${meta.height}`, `${meta.size ?? ''}`);
}
