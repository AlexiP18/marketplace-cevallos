const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { RequestContext, Channel, LanguageCode, CurrencyCode } = require('@vendure/core');
const { jobContext } = require('../src/plugins/marketplace/job-context');
const { MarketplaceFileService } = require('../src/plugins/marketplace/marketplace-file.service');
const { LabelPdfService } = require('../src/plugins/labeling/services/label-pdf.service');

function requestContext() {
    const channel = new Channel({ id: 7, code: 'taller', token: 'taller', defaultLanguageCode: LanguageCode.es, defaultCurrencyCode: CurrencyCode.USD, pricesIncludeTax: true });
    const req = { headers: { authorization: 'Bearer secreto-del-usuario', cookie: 'session=cookie-privada' }, method: 'POST', url: '/admin-api', ip: '127.0.0.1' };
    return new RequestContext({ apiType: 'admin', isAuthorized: true, authorizedAsOwnerOnly: false, channel, languageCode: LanguageCode.es, req });
}

test('el contexto de un trabajo no guarda la petición HTTP ni sus credenciales', () => {
    const ctx = requestContext();
    assert.match(JSON.stringify(ctx.serialize()), /secreto-del-usuario/, 'precondición: Vendure serializa la petición');
    const stored = jobContext(ctx);
    const text = JSON.stringify(stored);
    assert.ok(!('_req' in stored));
    assert.doesNotMatch(text, /secreto-del-usuario|cookie-privada|authorization/i);
    assert.equal(String(RequestContext.deserialize(stored).channelId), '7', 'el Worker conserva el canal');
});

test('los trabajos de archivos se encolan sin cabeceras de autenticación', async () => {
    const queued = [];
    const service = new MarketplaceFileService({ isWorker: false }, { validate: async () => {} }, {}, { privateFiles: os.tmpdir() });
    service.queue = { add: async (name, data) => { queued.push({ name, data }); return { id: '1' }; } };
    await service.labels(requestContext(), { items: [] });
    assert.equal(queued.length, 1);
    assert.doesNotMatch(JSON.stringify(queued[0].data), /secreto-del-usuario|cookie-privada/);
});

test('los productores fallan en un tiempo acotado y los Workers conservan la conexión bloqueante', () => {
    const { MarketplacePlugin } = require('../src/plugins/marketplace/marketplace.plugin');
    require('../src/vendure-config');
    const { redis, redisProducer } = MarketplacePlugin.options;
    assert.equal(redis.maxRetriesPerRequest, null, 'BullMQ exige null en Workers y QueueEvents');
    assert.equal(redisProducer.maxRetriesPerRequest, 1);
    assert.equal(redisProducer.enableOfflineQueue, false);
    assert.equal(redisProducer.commandTimeout, 5000);
    assert.equal(redisProducer.host, redis.host);
});

test('un error a mitad de la escritura del PDF falla solo el trabajo, sin derribar el proceso', async () => {
    const fs = require('node:fs');
    const { Writable } = require('node:stream');
    const original = fs.createWriteStream;
    const crashes = [];
    const onCrash = error => crashes.push(error);
    process.on('uncaughtException', onCrash);
    // Disco lleno a mitad de la generación: el destino acepta la apertura y falla al escribir.
    fs.createWriteStream = () => new Writable({ write(_chunk, _encoding, callback) { setTimeout(() => callback(Object.assign(new Error('ENOSPC: no queda espacio'), { code: 'ENOSPC' })), 5); } });
    try {
        const service = new LabelPdfService(
            { getRepository: () => ({ findOne: () => new Promise(resolve => setTimeout(() => resolve(null), 50)) }) },
            {}, { complete: async () => {} },
            { assetOptions: { assetStorageStrategy: { readFileToBuffer: async () => { throw new Error('sin imágenes'); } } } },
            { privateFiles: os.tmpdir() },
        );
        const input = {
            draft: { widthMm: 50, heightMm: 30, design: JSON.stringify({ objects: [] }) },
            layout: { paper: 'a4', columns: 1, rows: 1, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 },
            items: [], batchCode: 'lote',
        };
        await assert.rejects(service.build(requestContext(), input), error => error.code === 'ENOSPC');
        await new Promise(resolve => setTimeout(resolve, 50));
        assert.deepEqual(crashes.map(error => error.message), []);
    } finally {
        fs.createWriteStream = original;
        process.off('uncaughtException', onCrash);
    }
});
