const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Asset, AssetType, Product } = require('@vendure/core');
const { SellerMediaAccountService, MOVED_COPY_RETENTION_DAYS, friendlyCloudinaryError } = require('../src/plugins/media/seller-media-account.service');
const { SellerMediaAccount } = require('../src/plugins/media/entities/seller-media-account.entity');
const { MediaPendingDeletion } = require('../src/plugins/media/entities/media-pending-deletion.entity');
const { MediaStorageStrategy, accountIdentifier, parseAccountIdentifier } = require('../src/plugins/media/asset-storage');
const { SellerProfile } = require('../src/plugins/multivendor/entities/seller-profile.entity');
const { CredentialsCipher } = require('../src/plugins/payments/credentials-cipher');

const cipher = CredentialsCipher.forDevelopment();
const image = (id, source) => ({ id, type: AssetType.IMAGE, source, preview: source.replace('/source/', '/preview/').replace('.jpg', '__preview.jpg') });

/** fetch simulado de Cloudinary: guarda las llamadas y responde según `routes`. */
function fakeCloudinary(routes = {}) {
    const calls = [];
    const request = async (url, init = {}) => {
        const fields = init.body instanceof FormData ? Object.fromEntries([...init.body.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : `<archivo ${v.size} B>`])) : undefined;
        calls.push({ url, method: init.method || 'GET', fields });
        const route = Object.keys(routes).find(key => url.includes(key));
        const reply = route ? routes[route] : { status: 404 };
        return new Response(Buffer.isBuffer(reply.body) ? reply.body : JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
    };
    return { calls, request };
}

/** Conexión simulada: solo lo que usa el servicio. */
function fakeDb({ product, account = null, protectedIds = [], due = [], inUse = [], profile = true }) {
    const state = { assetUpdates: [], pending: [], deletedRows: [], sql: [] };
    const accounts = {
        count: async () => (account ? 1 : 0),
        createQueryBuilder: () => {
            const qb = { addSelect: () => qb, where: (_sql, params) => { qb.params = params; return qb; },
                getOne: async () => (account && (qb.params.channelId === account.channelId || qb.params.cloudName === account.cloudName) ? account : null) };
            return qb;
        },
        update: async (_where, values) => { Object.assign(account, values); },
        findOneBy: async ({ channelId }) => (account?.channelId === channelId ? account : null),
        save: async entity => { account = entity; state.saved = entity; return entity; },
        delete: async () => { account = null; },
    };
    const repos = new Map([
        [Product, { findOne: async () => product }],
        [SellerMediaAccount, accounts],
        [MediaPendingDeletion, { save: async rows => { state.pending.push(...rows); }, find: async () => due, delete: async ({ id }) => { state.deletedRows.push(id); } }],
        [Asset, { exists: async ({ where }) => where.some(condition => inUse.includes(condition.source ?? condition.preview)) }],
        [SellerProfile, { findOne: async () => (profile ? { id: 1 } : null) }],
    ]);
    const rawConnection = {
        getRepository: entity => repos.get(entity),
        query: async (sql, params) => { state.sql.push({ sql, params }); return [{ protected: protectedIds.includes(params[0]) }]; },
        createQueryBuilder: () => ({ update: () => ({ set: values => ({ where: (_sql, params) => ({ execute: async () => { state.assetUpdates.push({ ...params, ...values }); return { affected: 1 }; } }) }) }) }),
    };
    return { state, connection: { rawConnection, getRepository: (_ctx, entity) => repos.get(entity) }, account: () => account };
}

function service(db, request, extra = {}) {
    const events = [];
    const deleted = [];
    const storage = { readFileToBuffer: async id => Buffer.from(`bytes:${id}`), deleteFile: async id => { deleted.push(id); } };
    const quota = { usedBytes: async () => 1234, quotaBytes: 5 * 1024 ** 3 };
    const instance = new SellerMediaAccountService(db.connection, { publish: async event => { events.push(event); } }, {}, { assetOptions: { assetStorageStrategy: storage } }, quota,
        { folder: 'calzarte', credentials: cipher, fetch: request, ...extra });
    return { instance, events, deleted };
}

const workshopAccount = () => ({ id: 9, channelId: 2, cloudName: 'taller-nike', apiKey: '123456789012345', secretCiphertext: cipher.encrypt('secreto-del-taller'), lastError: 'Invalid api_key', lastErrorAt: new Date() });
const ctx = { serialize: () => ({}), userHasAllPermissions: () => true, channelId: 2 };

test('las fotos del producto pasan a la cuenta del taller; el logo y las ya trasladadas no (ECOMM-103)', async () => {
    const photo = image(1, 'talleres/nike/source/aa/zapato.jpg');
    const logo = image(2, 'talleres/nike/source/bb/logo.jpg');
    const moved = image(3, accountIdentifier('taller-nike', 'calzarte/talleres/nike/source/cc/otra.jpg'));
    const product = { id: 10, channels: [{ id: 1, code: '__default_channel__' }, { id: 2, code: 'nike' }], featuredAsset: photo,
        assets: [{ asset: photo }, { asset: logo }], variants: [{ featuredAsset: moved, assets: [] }] };
    const db = fakeDb({ product, account: workshopAccount(), protectedIds: [2] });
    const cloud = fakeCloudinary({ '/image/upload': { body: { public_id: 'x' } } });
    const { instance, events } = service(db, cloud.request);
    const before = Date.now();

    assert.deepEqual(await instance.moveProductImages(ctx, 10), { moved: 1 });
    const uploads = cloud.calls.filter(call => call.url.endsWith('/image/upload'));
    assert.deepEqual(uploads.map(call => [call.url, call.fields.public_id]), [
        ['https://api.cloudinary.com/v1_1/taller-nike/image/upload', 'calzarte/talleres/nike/source/aa/zapato'],
        ['https://api.cloudinary.com/v1_1/taller-nike/image/upload', 'calzarte/talleres/nike/preview/aa/zapato__preview'],
    ], 'original y vista previa, en la cuenta del taller');
    assert.equal(uploads[0].fields.file, `<archivo ${Buffer.from('bytes:talleres/nike/source/aa/zapato.jpg').length} B>`, 'el archivo sale del almacenamiento del sistema');
    assert.deepEqual(db.state.assetUpdates, [{ id: 1, old: 'talleres/nike/source/aa/zapato.jpg',
        source: 'cuenta/taller-nike/calzarte/talleres/nike/source/aa/zapato.jpg', preview: 'cuenta/taller-nike/calzarte/talleres/nike/preview/aa/zapato__preview.jpg' }]);
    assert.deepEqual(db.state.pending.map(row => row.identifier), ['talleres/nike/source/aa/zapato.jpg', 'talleres/nike/preview/aa/zapato__preview.jpg'], 'la copia del sistema se borra más tarde');
    const days = (db.state.pending[0].deleteAfter.getTime() - before) / 86_400_000;
    assert.ok(days >= MOVED_COPY_RETENTION_DAYS - 0.01 && days <= MOVED_COPY_RETENTION_DAYS + 0.01);
    assert.equal(events.length, 1, 'actualiza el índice de búsqueda');
    assert.equal(events[0].type, 'updated');
    assert.equal(db.account().lastError, null, 'un traslado correcto borra el aviso anterior');
    const regex = db.state.sql[0].params[1];
    assert.ok(new RegExp(regex.replace('"?1"?', '"?2"?')).test('[{"wallet":"deuna","qrAssetId":"2"}]'), 'detecta el QR de una billetera');
});

test('si la cuenta del taller falla, la foto se queda en el sistema y se guarda el aviso', async () => {
    const photo = image(1, 'talleres/nike/source/aa/zapato.jpg');
    const product = { id: 10, channels: [{ id: 2, code: 'nike' }], featuredAsset: photo, assets: [], variants: [] };
    const account = { ...workshopAccount(), lastError: null, lastErrorAt: null };
    const db = fakeDb({ product, account });
    const cloud = fakeCloudinary({ '/image/upload': { status: 420, body: { error: { message: 'Rate Limit Exceeded' } } } });
    const { instance, events } = service(db, cloud.request);
    const result = await instance.moveProductImages(ctx, 10);
    assert.equal(result.moved, 0);
    assert.match(result.error, /límite de operaciones/, 'motivo comprensible');
    assert.deepEqual(db.state.assetUpdates, [], 'la imagen sigue apuntando al sistema');
    assert.deepEqual(db.state.pending, []);
    assert.equal(events.length, 0);
    assert.match(db.account().lastError, /límite de operaciones/);
    assert.match(friendlyCloudinaryError('Cloudinary: Invalid Signature abc. String to sign - x'), /credenciales ya no son válidas/);
    assert.equal(friendlyCloudinaryError('Cloudinary: algo raro'), 'Cloudinary: algo raro');
    assert.ok(db.account().lastErrorAt instanceof Date);
});

test('un fallo del sistema (no de Cloudinary) no se muestra al taller como problema de su cuenta', async () => {
    const photo = image(1, 'talleres/nike/source/aa/zapato.jpg');
    const product = { id: 10, channels: [{ id: 2, code: 'nike' }], featuredAsset: photo, assets: [], variants: [] };
    const account = { ...workshopAccount(), lastError: null, lastErrorAt: null };
    const db = fakeDb({ product, account });
    const cloud = fakeCloudinary({ '/image/upload': { body: { public_id: 'x' } } });
    const { instance } = service(db, cloud.request);
    instance.config.assetOptions.assetStorageStrategy.readFileToBuffer = async () => { throw new Error('ENOENT: archivo del sistema no encontrado'); };
    await assert.rejects(instance.moveProductImages(ctx, 10), /ENOENT/, 'el trabajo falla y queda en el registro del Worker');
    assert.equal(db.account().lastError, null, 'sin aviso de «problema con tu Cloudinary»');
    assert.equal(cloud.calls.length, 0);
});

test('sin cuenta conectada, o con un producto de varios talleres, no se traslada nada', async () => {
    const photo = image(1, 'talleres/nike/source/aa/zapato.jpg');
    const cloud = fakeCloudinary();
    const single = { id: 10, channels: [{ id: 2, code: 'nike' }], featuredAsset: photo, assets: [], variants: [] };
    assert.deepEqual(await service(fakeDb({ product: single }), cloud.request).instance.moveProductImages(ctx, 10), { moved: 0 });
    const shared = { ...single, channels: [{ id: 2, code: 'nike' }, { id: 3, code: 'ambey' }] };
    assert.deepEqual(await service(fakeDb({ product: shared, account: workshopAccount() }), cloud.request).instance.moveProductImages(ctx, 10), { moved: 0 });
    assert.equal(cloud.calls.length, 0);
});

test('conectar verifica con Cloudinary y cifra el secreto', async () => {
    const ok = fakeCloudinary({ '/ping': { body: { status: 'ok' } } });
    const db = fakeDb({});
    const { instance, events } = service(db, ok.request);
    await assert.rejects(instance.save(ctx, { cloudName: 'taller nike', apiKey: '123456789012345', apiSecret: 'abcdefghijklmnop' }), /cloud name/);
    await assert.rejects(instance.save(ctx, { cloudName: 'taller-nike', apiKey: 'abc', apiSecret: 'abcdefghijklmnop' }), /API key/);
    const rejected = fakeCloudinary({ '/ping': { status: 401, body: { error: { message: 'Invalid' } } } });
    await assert.rejects(service(fakeDb({}), rejected.request).instance.save(ctx, { cloudName: 'taller-nike', apiKey: '123456789012345', apiSecret: 'abcdefghijklmnop' }), /rechazó estas credenciales/);

    const status = await instance.save(ctx, { cloudName: ' taller-nike ', apiKey: '123456789012345', apiSecret: 'abcdefghijklmnop' });
    assert.deepEqual([status.connected, status.cloudName, status.apiKey, status.lastError], [true, 'taller-nike', '123456789012345', null]);
    assert.deepEqual([status.storageUsedBytes, status.storageQuotaBytes], [1234, 5 * 1024 ** 3], 'el estado incluye el espacio usado (ECOMM-105)');
    assert.ok(!('apiSecret' in status) && !Object.values(status).includes('abcdefghijklmnop'), 'el secreto no vuelve por la API');
    assert.notEqual(db.state.saved.secretCiphertext, 'abcdefghijklmnop');
    assert.equal(cipher.decrypt(db.state.saved.secretCiphertext), 'abcdefghijklmnop');
    assert.equal(ok.calls.at(-1).url, 'https://api.cloudinary.com/v1_1/taller-nike/ping');
    assert.equal(events.at(-1).constructor.name, 'SellerMediaAccountConnectedEvent', 'al conectar se trasladan las fotos existentes');
    assert.equal(events.at(-1).channelId, 2);

    const notWorkshop = service(fakeDb({ profile: false }), ok.request).instance;
    assert.equal((await notWorkshop.status(ctx)).workshop, false, 'el superadmin ve el estado sin error');
    await assert.rejects(notWorkshop.save(ctx, { cloudName: 'taller-nike', apiKey: '123456789012345', apiSecret: 'abcdefghijklmnop' }), /canal de un taller/);
});

test('borrar una foto trasladada la elimina de la cuenta del taller', async () => {
    const cloud = fakeCloudinary({ '/image/destroy': { body: { result: 'ok' } } });
    const { instance } = service(fakeDb({ account: workshopAccount() }), cloud.request);
    await instance.deleteFromAccount(image(1, accountIdentifier('taller-nike', 'calzarte/talleres/nike/source/aa/zapato.jpg')));
    assert.deepEqual(cloud.calls.map(call => [call.url, call.fields.public_id]), [
        ['https://api.cloudinary.com/v1_1/taller-nike/image/destroy', 'calzarte/talleres/nike/source/aa/zapato'],
        ['https://api.cloudinary.com/v1_1/taller-nike/image/destroy', 'calzarte/talleres/nike/preview/aa/zapato__preview'],
    ]);
    const system = fakeCloudinary();
    await service(fakeDb({ account: workshopAccount() }), system.request).instance.deleteFromAccount(image(2, 'talleres/nike/source/aa/zapato.jpg'));
    assert.equal(system.calls.length, 0, 'las del sistema las borra Vendure');
});

test('la tarea programada borra las copias vencidas que ya nadie usa', async () => {
    const due = [{ id: 1, identifier: 'talleres/nike/source/aa/zapato.jpg' }, { id: 2, identifier: 'talleres/nike/source/bb/usada.jpg' }];
    const db = fakeDb({ due, inUse: ['talleres/nike/source/bb/usada.jpg'] });
    const { instance, deleted } = service(db, fakeCloudinary().request);
    assert.equal(await instance.deleteMovedCopies(), 1);
    assert.deepEqual(deleted, ['talleres/nike/source/aa/zapato.jpg']);
    assert.deepEqual(db.state.deletedRows, [1, 2]);
});

test('las fotos de la cuenta de un taller se entregan desde su CDN y solo el traslado las escribe', async () => {
    const id = accountIdentifier('taller-nike', 'calzarte/talleres/nike/source/aa/zapato.jpg');
    assert.deepEqual(parseAccountIdentifier(id), { cloudName: 'taller-nike', fullPath: 'calzarte/talleres/nike/source/aa/zapato.jpg' });
    assert.equal(parseAccountIdentifier('talleres/nike/source/aa/zapato.jpg'), undefined);
    assert.throws(() => parseAccountIdentifier('cuenta/x/../../etc/passwd'), /no válido/);
    const inner = { deleteFile: async () => { throw new Error('no debe llamarse'); }, toAbsoluteUrl: (_r, value) => `sistema:${value}` };
    const cdn = fakeCloudinary({ 'res.cloudinary.com/taller-nike/image/upload/v1/calzarte/talleres/nike/source/aa/zapato.jpg': { body: Buffer.from('foto') } });
    const storage = new MediaStorageStrategy(inner, cdn.request);
    assert.equal(storage.toAbsoluteUrl({}, id), 'https://res.cloudinary.com/taller-nike/image/upload/f_auto,q_auto/v1/calzarte/talleres/nike/source/aa/zapato.jpg');
    assert.equal(storage.toAbsoluteUrl({}, 'talleres/nike/source/aa/zapato.jpg'), 'sistema:talleres/nike/source/aa/zapato.jpg');
    assert.equal((await storage.readFileToBuffer(id)).toString(), 'foto', 'las etiquetas PDF pueden leerla');
    assert.equal(await storage.fileExists(id), true);
    await storage.deleteFile(id);
    await assert.rejects(storage.writeFileFromBuffer(id, Buffer.from('x')), /solo las escribe el traslado/);
});

test('la cuenta del taller se registra como plugin, con migración y sin exponer el secreto', () => {
    const plugin = fs.readFileSync(path.join(__dirname, '../src/plugins/media/media.plugin.ts'), 'utf8');
    assert.match(plugin, /type SellerCloudinaryStatus \{[^}]*connected: Boolean!/);
    assert.doesNotMatch(plugin.split('input SellerCloudinaryInput')[0], /apiSecret/, 'el estado no incluye el secreto');
    assert.match(plugin, /schedule: cron => cron\.every\(1\)\.hours\(\)/);
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791777800000-seller-media-account.ts'), 'utf8');
    assert.match(migration, /"secretCiphertext" text NOT NULL/);
    assert.match(migration, /REFERENCES "channel"\("id"\) ON DELETE CASCADE/);
    const entity = fs.readFileSync(path.join(__dirname, '../src/plugins/media/entities/seller-media-account.entity.ts'), 'utf8');
    assert.match(entity, /@Column\(\{ type: 'text', select: false \}\)\s*secretCiphertext/);
});

test('ECOMM-165: si la foto falta en la cuenta del taller, no se borra la copia del sistema y la imagen vuelve a ella', async () => {
    const sourceId = 'talleres/nike/source/4c/zapatilla.jpeg';
    const previewId = 'talleres/nike/preview/7b/zapatilla__preview.jpeg';
    const moved = { id: 59, source: `cuenta/taller-nike/calzarte/${sourceId}`, preview: `cuenta/taller-nike/calzarte/${previewId}` };
    const run = async (routes, local = [sourceId, previewId]) => {
        const db = fakeDb({ due: [{ id: 1, identifier: sourceId }], account: workshopAccount() });
        db.connection.rawConnection.query = async (sql, params) => { db.state.sql.push({ sql, params }); return /FROM asset/.test(sql) ? [moved] : []; };
        db.connection.rawConnection.getRepository(Asset).findOne = async () => ({ id: 59 });
        const { instance, deleted, events } = service(db, fakeCloudinary(routes).request);
        instance.config.assetOptions.assetStorageStrategy.fileExists = async id => local.includes(id);
        return { result: await instance.deleteMovedCopies(), deleted, events, db };
    };
    const missing = await run({});
    assert.equal(missing.result, 0);
    assert.deepEqual(missing.deleted, [], 'la copia del sistema no se borra');
    assert.deepEqual(missing.db.state.assetUpdates, [{ id: 59, old: moved.source, source: sourceId, preview: previewId }], 'la imagen vuelve a la copia del sistema');
    assert.match(missing.db.account().lastError, /Faltan fotos en tu cuenta de Cloudinary/);
    assert.deepEqual(missing.events.map(event => event.type), ['updated'], 'se actualiza el índice de búsqueda');
    assert.deepEqual(missing.db.state.deletedRows, [1]);
    const head = missing.db.state.sql.find(entry => /FROM asset/.test(entry.sql));
    assert.deepEqual(head.params, [`/calzarte/${sourceId}`.length, `/calzarte/${sourceId}`]);

    const present = await run({ [`res.cloudinary.com/taller-nike/image/upload/v1/calzarte/${sourceId}`]: { body: Buffer.from('foto') } });
    assert.deepEqual(present.deleted, [sourceId], 'con la foto en la cuenta, la copia se borra como antes');
    assert.deepEqual(present.db.state.assetUpdates, []);

    const unclear = await run({ 'res.cloudinary.com': { status: 503 } });
    assert.deepEqual([unclear.deleted, unclear.db.state.deletedRows], [[], []], 'sin respuesta clara, se reintenta en la próxima ejecución');
});
