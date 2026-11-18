const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { WorkshopStorageService, DEFAULT_WORKSHOP_QUOTA_BYTES } = require('../src/plugins/media/workshop-storage.service');
const { WorkshopStorageQuotaInterceptor } = require('../src/plugins/media/workshop-storage-quota.interceptor');
const { SellerMediaAccount } = require('../src/plugins/media/entities/seller-media-account.entity');
const { SellerProfile } = require('../src/plugins/multivendor/entities/seller-profile.entity');

const GB = 1024 ** 3;
function storage({ workshop = true, cloudinary = false, used = 0, quota } = {}) {
    const queries = [];
    const repos = new Map([
        [SellerProfile, { count: async () => (workshop ? 1 : 0) }],
        [SellerMediaAccount, { count: async () => (cloudinary ? 1 : 0), manager: { query: async (sql, params) => { queries.push({ sql, params }); return [{ used: String(used) }]; } } }],
    ]);
    const service = new WorkshopStorageService({ getRepository: (_ctx, entity) => repos.get(entity) }, quota ? { workshopQuotaBytes: quota } : {});
    return { service, queries };
}
const ctx = { channelId: 6 };

test('cada taller tiene 5 GB de imágenes en el sistema; solo cuentan las que siguen en el sistema (ECOMM-105)', async () => {
    assert.equal(DEFAULT_WORKSHOP_QUOTA_BYTES, 5 * GB);
    const { service, queries } = storage({ used: 2.5 * GB });
    assert.equal(service.quotaBytes, 5 * GB);
    assert.equal(await service.usedBytes(ctx, 6), 2.5 * GB);
    assert.match(queries[0].sql, /SUM\(a\."fileSize"\)/);
    assert.match(queries[0].sql, /ac\."channelId" = \$1/);
    assert.match(queries[0].sql, /a\."source" NOT LIKE 'cuenta\/%'/, 'las trasladadas a su Cloudinary no cuentan');
    assert.deepEqual(queries[0].params, [6]);
    assert.equal(storage({ quota: 1 * GB }).service.quotaBytes, GB, 'configurable');
    const { formatGigabytes } = require('../src/plugins/media/workshop-storage.service');
    assert.deepEqual([formatGigabytes(5 * GB), formatGigabytes(7.5 * 1024 ** 2)], ['5 GB', '7,5 MB']);
});

test('al alcanzar el cupo se rechaza la subida y se sugiere Cloudinary', async () => {
    await assert.doesNotReject(storage({ used: 4.9 * GB }).service.assertCanUpload(ctx));
    await assert.rejects(storage({ used: 5 * GB }).service.assertCanUpload(ctx), error => {
        assert.match(error.message, /Alcanzaste el límite de 5 GB de imágenes en el sistema/);
        assert.match(error.message, /conecta tu cuenta de Cloudinary en Multivendedor → Imágenes/);
        return true;
    });
    await assert.doesNotReject(storage({ used: 9 * GB, cloudinary: true }).service.assertCanUpload(ctx), 'con Cloudinary conectado, sus fotos salen del sistema');
    await assert.doesNotReject(storage({ used: 9 * GB, workshop: false }).service.assertCanUpload(ctx), 'el marketplace no tiene cupo');
});

test('el cupo se comprueba solo en createAssets de la Admin API', async () => {
    const calls = [];
    const interceptor = new WorkshopStorageQuotaInterceptor({ assertCanUpload: async c => { calls.push(c); } });
    const handled = { handle: () => 'continúa' };
    const context = fieldName => ({
        getType: () => 'graphql',
        getArgs: () => [{}, {}, { req: { ['vendureRequestContext']: { channelId: 6 } } }, { fieldName, operation: { operation: 'mutation' }, parentType: { name: 'Mutation' } }],
        getHandler: () => {}, getClass: () => {},
    });
    assert.equal(await interceptor.intercept(context('updateProduct'), handled), 'continúa');
    assert.equal(calls.length, 0);
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/media/workshop-storage-quota.interceptor.ts'), 'utf8');
    assert.match(source, /info\.fieldName !== 'createAssets'/);
    assert.match(source, /await this\.storage\.assertCanUpload\(internal_getRequestContext/);
    const plugin = fs.readFileSync(path.join(__dirname, '../src/plugins/media/media.plugin.ts'), 'utf8');
    assert.match(plugin, /\{ provide: APP_INTERCEPTOR, useClass: WorkshopStorageQuotaInterceptor \}/);
    assert.match(plugin, /storageUsedBytes: Float!/);
    const config = fs.readFileSync(path.join(__dirname, '../src/vendure-config.ts'), 'utf8');
    assert.match(config, /Number\(process\.env\.WORKSHOP_IMAGE_QUOTA_GB \|\| 5\)/);
    assert.match(config, /workshopQuotaBytes: workshopImageQuotaBytes/);
});
