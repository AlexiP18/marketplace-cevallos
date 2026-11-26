const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const sharp = require('sharp');
const { normalizeSourceImage, SOURCE_MAX_SIZE } = require('../src/plugins/media/image-normalization');
const { ChannelAssetNamingStrategy, channelAssetFolder } = require('../src/plugins/media/channel-asset-naming-strategy');
const { CloudinaryAssetStorageStrategy, parseCloudinaryUrl } = require('../src/plugins/media/cloudinary-asset-storage-strategy');
const { MediaStorageStrategy, mediaStorageFactory } = require('../src/plugins/media/asset-storage');

const credentials = { cloudName: 'demo', apiKey: '1234', apiSecret: 'secreto' };

function memoryStorage(files = {}) {
    const data = new Map(Object.entries(files));
    return {
        data,
        writeFileFromBuffer: async (name, buffer) => { data.set(name, buffer); return name; },
        writeFileFromStream: async () => { throw new Error('no usado'); },
        readFileToBuffer: async name => { if (!data.has(name)) throw new Error('no existe'); return data.get(name); },
        readFileToStream: async () => { throw new Error('no usado'); },
        deleteFile: async name => { data.delete(name); },
        fileExists: async name => data.has(name),
        toAbsoluteUrl: (_req, id) => `https://tienda.example/assets/${id}`,
    };
}

/** fetch simulado de Cloudinary: guarda las llamadas y responde según `routes`. */
function fakeCloudinary(routes = {}) {
    const calls = [];
    const request = async (url, init = {}) => {
        const fields = init.body instanceof FormData ? Object.fromEntries([...init.body.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : `<archivo ${v.size} B>`])) : undefined;
        calls.push({ url, method: init.method || 'GET', fields, headers: init.headers });
        const route = Object.keys(routes).find(key => url.includes(key));
        const reply = route ? routes[route] : { status: 404 };
        const body = reply.body ?? {};
        return new Response(Buffer.isBuffer(body) ? body : JSON.stringify(body), { status: reply.status ?? 200 });
    };
    return { calls, request };
}

const photo = (width, height, extra = s => s) => extra(sharp({ create: { width, height, channels: 3, background: '#7A3E1C' } })).jpeg().toBuffer();

test('los originales se giran, se reducen a 2000 px y pierden EXIF y GPS (ECOMM-102)', async () => {
    const original = await photo(4160, 3120, s => s.withExif({ IFD0: { Make: 'Telefono' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '1/1 14/1 0/1' } }).withMetadata({ orientation: 6 }));
    const before = await sharp(original).metadata();
    assert.ok(before.exif && before.orientation === 6, 'la foto de prueba trae EXIF y orientación');
    const result = await normalizeSourceImage('foto.jpg', original);
    const after = await sharp(result).metadata();
    assert.equal(SOURCE_MAX_SIZE, 2000);
    assert.deepEqual([after.width, after.height], [1500, 2000], 'girada (orientación 6) y reducida');
    assert.equal(after.exif, undefined, 'sin EXIF ni GPS');
    assert.equal(after.format, 'jpeg', 'conserva el formato');
});

test('las imágenes que ya cumplen, y los archivos que no son fotos, se guardan sin cambios', async () => {
    const small = await sharp({ create: { width: 800, height: 600, channels: 4, background: '#fff' } }).png().toBuffer();
    assert.equal(await normalizeSourceImage('logo.png', small), small);
    const pdf = Buffer.from('%PDF-1.4 prueba');
    assert.equal(await normalizeSourceImage('catalogo.pdf', pdf), pdf);
    const broken = Buffer.from('no es una imagen');
    assert.equal(await normalizeSourceImage('rota.jpg', broken), broken);
});

test('solo se normalizan los originales; las vistas previas y la caché se guardan tal cual', async () => {
    const inner = memoryStorage();
    const storage = new MediaStorageStrategy(inner);
    const big = await photo(3000, 1000);
    await storage.writeFileFromStream('talleres/nike/source/3f/foto.jpg', Readable.from(big));
    await storage.writeFileFromBuffer('talleres/nike/preview/3f/foto__preview.jpg', big);
    assert.equal((await sharp(inner.data.get('talleres/nike/source/3f/foto.jpg')).metadata()).width, 2000);
    assert.equal(inner.data.get('talleres/nike/preview/3f/foto__preview.jpg'), big);
    assert.equal(storage.toAbsoluteUrl({}, 'x/source/a.jpg'), 'https://tienda.example/assets/x/source/a.jpg');
});

test('cada taller guarda sus imágenes en su carpeta; el marketplace en la suya', () => {
    const naming = new ChannelAssetNamingStrategy();
    const nike = { channel: { code: 'Nike Calzado' } };
    const source = naming.generateSourceFileName(nike, 'Foto 1.JPG');
    assert.match(source, /^talleres\/nike-calzado\/source\/[0-9a-f]{2}\/foto-1\.jpg$/);
    assert.match(naming.generatePreviewFileName(nike, source), /^talleres\/nike-calzado\/preview\/[0-9a-f]{2}\/foto-1__preview\.jpg$/);
    assert.match(naming.generateSourceFileName(nike, 'Foto 1.JPG', source), /\/foto-1__02\.jpg$/, 'nombre en conflicto');
    assert.equal(channelAssetFolder({ channel: { code: '__default_channel__' } }), 'marketplace');
    assert.equal(channelAssetFolder({ channel: { code: 'cache' } }), 'talleres/cache', 'no choca con la caché');
    assert.equal(channelAssetFolder(undefined), 'marketplace');
});

test('CLOUDINARY_URL y CLOUDINARY_FOLDER se validan', () => {
    assert.equal(parseCloudinaryUrl(''), undefined);
    assert.deepEqual(parseCloudinaryUrl(' cloudinary://1234:secreto@demo '), credentials);
    assert.throws(() => parseCloudinaryUrl('https://demo.cloudinary.com'), /formato/);
    assert.throws(() => new CloudinaryAssetStorageStrategy(credentials, '../otra', memoryStorage()), /CLOUDINARY_FOLDER/);
});

test('las URLs públicas salen del CDN de Cloudinary con formato y calidad automáticos', () => {
    const storage = new CloudinaryAssetStorageStrategy(credentials, 'calzarte', memoryStorage());
    assert.equal(storage.toAbsoluteUrl({}, 'talleres/nike/preview/3f/foto__preview.jpg'), 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/calzarte/talleres/nike/preview/3f/foto__preview.jpg');
    assert.equal(storage.toAbsoluteUrl({}, 'source/70/catalogo.pdf'), 'https://res.cloudinary.com/demo/raw/upload/v1/calzarte/source/70/catalogo.pdf');
    assert.equal(storage.toAbsoluteUrl({}, 'source/70/video.mp4'), 'https://res.cloudinary.com/demo/video/upload/v1/calzarte/source/70/video.mp4');
    assert.equal(storage.toAbsoluteUrl({}, 'cache/preview/70/a_transform.jpg'), 'https://tienda.example/assets/cache/preview/70/a_transform.jpg', 'la caché sigue en el servidor');
    assert.equal(storage.toAbsoluteUrl({}, ''), '');
    assert.throws(() => storage.locate('source/../../etc/passwd'), /no válido/);
});

test('subir firma la petición, no envía el secreto y no reemplaza archivos existentes', async () => {
    const cloud = fakeCloudinary({ '/image/upload': { body: { public_id: 'calzarte/talleres/nike/source/3f/foto' } } });
    const storage = new CloudinaryAssetStorageStrategy(credentials, 'calzarte', memoryStorage(), cloud.request);
    const data = Buffer.from('imagen');
    assert.equal(await storage.writeFileFromBuffer('talleres/nike/source/3f/foto.jpg', data), 'talleres/nike/source/3f/foto.jpg', 'el identificador no cambia');
    const [upload] = cloud.calls;
    assert.equal(upload.url, 'https://api.cloudinary.com/v1_1/demo/image/upload');
    assert.equal(upload.fields.public_id, 'calzarte/talleres/nike/source/3f/foto');
    assert.equal(upload.fields.overwrite, 'false');
    assert.equal(upload.fields.file, '<archivo 6 B>');
    const expected = crypto.createHash('sha1').update(`overwrite=false&public_id=calzarte/talleres/nike/source/3f/foto&timestamp=${upload.fields.timestamp}secreto`).digest('hex');
    assert.equal(upload.fields.signature, expected);
    assert.ok(!Object.values(upload.fields).includes('secreto'), 'el secreto no viaja');
    // Vendure lee el original justo después de subirlo para generar la vista previa: se responde sin descargarlo.
    assert.equal(await storage.readFileToBuffer('talleres/nike/source/3f/foto.jpg'), data);
    assert.equal(cloud.calls.length, 1);

    const existing = fakeCloudinary({ '/image/upload': { body: { existing: true } } });
    const again = new CloudinaryAssetStorageStrategy(credentials, 'calzarte', memoryStorage(), existing.request);
    await assert.rejects(again.writeFileFromBuffer('talleres/nike/source/3f/foto.jpg', data), /Ya existe/);
    const failing = fakeCloudinary({ '/image/upload': { status: 400, body: { error: { message: 'File size too large' } } } });
    await assert.rejects(new CloudinaryAssetStorageStrategy(credentials, 'calzarte', memoryStorage(), failing.request).writeFileFromBuffer('a/source/b.jpg', data), /Cloudinary: File size too large/);
});

test('leer y comprobar usa Cloudinary y, mientras no se migre, el disco', async () => {
    const local = memoryStorage({ 'source/70/antigua.jpg': Buffer.from('disco'), 'cache/x.jpg': Buffer.from('cache') });
    const cloud = fakeCloudinary({
        'res.cloudinary.com/demo/image/upload/v1/calzarte/source/70/nueva.jpg': { body: Buffer.from('nube') },
        'resources/image/upload/calzarte/source/70/nueva': { body: { public_id: 'calzarte/source/70/nueva' } },
    });
    const storage = new CloudinaryAssetStorageStrategy(credentials, 'calzarte', local, cloud.request);
    assert.equal((await storage.readFileToBuffer('source/70/nueva.jpg')).toString(), 'nube');
    assert.equal((await storage.readFileToBuffer('source/70/antigua.jpg')).toString(), 'disco', 'aún sin migrar');
    assert.equal((await storage.readFileToBuffer('cache/x.jpg')).toString(), 'cache');
    assert.equal(await storage.fileExists('source/70/nueva.jpg'), true);
    assert.equal(await storage.fileExists('source/70/antigua.jpg'), true, 'también cuenta el disco, para no repetir nombres');
    assert.equal(await storage.fileExists('source/70/otra.jpg'), false);
    const lookup = cloud.calls.find(call => call.url.includes('/resources/'));
    assert.equal(lookup.headers.authorization, `Basic ${Buffer.from('1234:secreto').toString('base64')}`);
    await storage.writeFileFromBuffer('cache/y.jpg', Buffer.from('c'));
    assert.ok(local.data.has('cache/y.jpg'), 'la caché se escribe en disco');
});

test('borrar elimina el archivo de Cloudinary y la copia local anterior', async () => {
    const local = memoryStorage({ 'source/70/antigua.jpg': Buffer.from('disco') });
    const cloud = fakeCloudinary({ '/image/destroy': { body: { result: 'ok' } } });
    const storage = new CloudinaryAssetStorageStrategy(credentials, 'calzarte', local, cloud.request);
    await storage.deleteFile('source/70/antigua.jpg');
    assert.equal(cloud.calls[0].fields.public_id, 'calzarte/source/70/antigua');
    assert.equal(cloud.calls[0].fields.invalidate, 'true');
    assert.ok(!local.data.has('source/70/antigua.jpg'));
    const refused = fakeCloudinary({ '/image/destroy': { body: { result: 'error' } } });
    await assert.rejects(new CloudinaryAssetStorageStrategy(credentials, 'calzarte', memoryStorage(), refused.request).deleteFile('a/source/b.jpg'), /no eliminó/);
});

test('ECOMM-135: el sistema guarda en disco; CLOUDINARY_URL solo se avisa, y las etiquetas leen del almacenamiento', async () => {
    const config = fs.readFileSync(path.join(__dirname, '../src/vendure-config.ts'), 'utf8');
    assert.match(config, /namingStrategy: new ChannelAssetNamingStrategy\(\)/);
    assert.match(config, /storageStrategyFactory: mediaStorageFactory\(\{ legacyCloudinaryUrl: process\.env\.CLOUDINARY_URL \}\)/);
    assert.match(config, /const cloudinaryFolder = process\.env\.CLOUDINARY_FOLDER \|\| \(IS_DEV \? 'calzarte-dev' : 'calzarte'\);/);
    assert.match(config, /MediaPlugin\.init\(\{ folder: cloudinaryFolder, credentials: paymentCredentials, workshopQuotaBytes/, 'las cuentas de los talleres usan la carpeta');
    assert.doesNotMatch(config, /systemCloudName|parseCloudinaryUrl/);
    assert.ok(!fs.existsSync(path.join(__dirname, '../src/migrate-assets-to-cloudinary.ts')), 'sin migración al Cloudinary general');
    const os = require('node:os');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'));
    const storage = await mediaStorageFactory({ legacyCloudinaryUrl: 'cloudinary://1234:secreto@marketplace' })({ assetUploadDir: dir, route: 'assets' });
    assert.ok(storage instanceof MediaStorageStrategy);
    assert.ok(!(storage.inner instanceof CloudinaryAssetStorageStrategy), 'aunque la variable exista, no se usa una cuenta general');
    fs.rmSync(dir, { recursive: true, force: true });
    const labels = fs.readFileSync(path.join(__dirname, '../src/plugins/labeling/services/label-pdf.service.ts'), 'utf8');
    assert.match(labels, /assetStorageStrategy\.readFileToBuffer\(asset\.preview\)/);
    assert.doesNotMatch(labels, /options\.assets/);
});
