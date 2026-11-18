/**
 * Copia a Cloudinary las imágenes guardadas en disco (ECOMM-102), con las mismas rutas que usa la base de datos.
 *
 *   npm run assets:cloudinary -w server              # simulación: lista lo que subiría
 *   npm run assets:cloudinary -w server -- --apply   # sube y comprueba cada archivo en el CDN
 *   node dist/migrate-assets-to-cloudinary.js --apply   (producción, con server.env cargado)
 *
 * Los archivos se suben tal cual (sin reducirlos), para que coincidan con el ancho, alto y tamaño guardados en la base
 * de datos. Las URLs públicas llevan transformación (`f_auto,q_auto`), y Cloudinary no incluye metadatos en esas
 * entregas. Se puede repetir: lo que ya está en Cloudinary se omite. No borra nada del disco.
 */
import 'dotenv/config';
import { LocalAssetStorageStrategy } from '@vendure/asset-server-plugin';
import { readdir, readFile } from 'fs/promises';
import path from 'path';

import { CloudinaryAssetStorageStrategy, parseCloudinaryUrl } from './plugins/media/cloudinary-asset-storage-strategy';

async function filesIn(root: string, dir = ''): Promise<string[]> {
    const entries = await readdir(path.join(root, dir), { withFileTypes: true });
    const nested = await Promise.all(entries.map(async entry => {
        const relative = dir ? `${dir}/${entry.name}` : entry.name;
        if (entry.name.startsWith('.') || relative === 'cache') return [];
        if (entry.isDirectory()) return filesIn(root, relative);
        return entry.isFile() && /(^|\/)(source|preview)\//.test(relative) ? [relative] : [];
    }));
    return nested.flat().sort();
}

async function main() {
    const apply = process.argv.includes('--apply');
    const credentials = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
    if (!credentials) throw new Error('Define CLOUDINARY_URL antes de migrar.');
    const folder = process.env.CLOUDINARY_FOLDER || (process.env.APP_ENV === 'dev' ? 'calzarte-dev' : 'calzarte');
    const root = path.resolve(process.env.ASSETS_DIR || path.join(__dirname, '../static/assets'));
    const storage = new CloudinaryAssetStorageStrategy(credentials, folder, new LocalAssetStorageStrategy(root));
    const files = await filesIn(root);
    console.log(`${files.length} archivos en ${root} → Cloudinary «${credentials.cloudName}», carpeta «${folder}»${apply ? '' : ' (simulación; usa --apply para subir)'}`);
    const totals = { subidos: 0, yaEstaban: 0, errores: 0 };
    for (const file of files) {
        if (!apply) { console.log(`  subiría ${file}`); continue; }
        try {
            await storage.writeFileFromBuffer(file, await readFile(path.join(root, file)));
            totals.subidos++;
        } catch (error) {
            if (error instanceof Error && error.message.startsWith('Ya existe')) totals.yaEstaban++;
            else { totals.errores++; console.error(`  error en ${file}: ${error instanceof Error ? error.message : error}`); continue; }
        }
        const check = await fetch(storage.deliveryUrl(file, true), { method: 'HEAD' });
        if (!check.ok) { totals.errores++; console.error(`  ${file}: el CDN respondió ${check.status}`); }
    }
    if (apply) console.log(`Subidos: ${totals.subidos} · ya estaban: ${totals.yaEstaban} · errores: ${totals.errores}`);
    if (totals.errores) process.exitCode = 1;
}

main().catch(error => {
    console.error(`Migración fallida: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
});
