const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const sharp = require('sharp');
const { parseAvatarDataUrl, sniffImage, MAX_UPLOAD_BYTES, AVATAR_MESSAGES } = require('../src/plugins/marketplace/customer-avatar');
const { CustomerAvatarService } = require('../src/plugins/marketplace/customer-avatar.service');
const { AddCustomerAvatar1791781700000 } = require('../src/migrations/1791781700000-add-customer-avatar');
const { RATE_LIMIT_RULES } = require('../src/plugins/security/rate-limit');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const dataUrl = (type, bytes) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;

test('ECOMM-228: la foto se reconoce por sus bytes y no por el tipo declarado', async () => {
    const png = await sharp({ create: { width: 80, height: 80, channels: 3, background: '#a33' } }).png().toBuffer();
    const jpeg = await sharp(png).jpeg().toBuffer();
    const webp = await sharp(png).webp().toBuffer();
    assert.equal(sniffImage(png), 'image/png');
    assert.equal(sniffImage(jpeg), 'image/jpeg');
    assert.equal(sniffImage(webp), 'image/webp');
    assert.equal(sniffImage(Buffer.from('GIF89a')), null);
    assert.equal(parseAvatarDataUrl(dataUrl('image/png', png)).type, 'image/png');
    assert.deepEqual(parseAvatarDataUrl(dataUrl('image/png', jpeg)), { problem: 'mismatch' });
    assert.deepEqual(parseAvatarDataUrl(dataUrl('image/gif', Buffer.from('GIF89a'))), { problem: 'type' });
    assert.deepEqual(parseAvatarDataUrl('https://example.com/foto.png'), { problem: 'format' });
    assert.deepEqual(parseAvatarDataUrl(dataUrl('image/jpeg', Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0xff))), { problem: 'too-large' });
    assert.equal(MAX_UPLOAD_BYTES, 512 * 1024);
});

test('ECOMM-228: se guarda un WebP cuadrado de 320 px sin metadatos, y los errores dicen cómo seguir', async () => {
    let saved = null;
    const repository = { findOne: async () => null, save: async row => (saved = row), delete: async () => ({}) };
    const service = new CustomerAvatarService({ getRepository: () => repository }, { findOneByUserId: async () => ({ id: 7 }) });
    const ctx = { activeUserId: 3 };
    const photo = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#357' } }).withMetadata({ exif: { IFD0: { Copyright: 'GPS' } } }).jpeg().toBuffer();
    const result = await service.set(ctx, dataUrl('image/jpeg', photo));
    assert.ok(result.startsWith('data:image/webp;base64,'));
    assert.equal(saved.customerId, 7);
    const meta = await sharp(saved.data).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height, Boolean(meta.exif)], ['webp', 320, 320, false]);
    assert.equal(saved.bytes, saved.data.length);
    const tiny = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#888' } }).png().toBuffer();
    await assert.rejects(service.set(ctx, dataUrl('image/png', tiny)), { message: AVATAR_MESSAGES.dimensions });
    await assert.rejects(service.set(ctx, dataUrl('image/jpeg', photo.subarray(0, 2000))), { message: AVATAR_MESSAGES.unreadable });
    const anonymous = new CustomerAvatarService({ getRepository: () => repository }, { findOneByUserId: async () => undefined });
    await assert.rejects(anonymous.set({}, dataUrl('image/jpeg', photo)), { message: AVATAR_MESSAGES['no-customer'] });
});

test('ECOMM-228: tabla de una foto por cliente, mutaciones del dueño y límite de intentos', async () => {
    const queries = [];
    await new AddCustomerAvatar1791781700000().up({ query: async sql => queries.push(sql) });
    assert.match(queries[0], /"bytes" > 0 AND "bytes" <= 524288/);
    assert.match(queries[0], /REFERENCES "customer"\("id"\) ON DELETE CASCADE/);
    assert.match(queries[1], /CREATE UNIQUE INDEX "IDX_customer_avatar_customer"/);
    const resolver = read('src/plugins/marketplace/customer-avatar.resolver.ts');
    assert.equal((resolver.match(/@Allow\(Permission\.Owner\)/g) || []).length, 3);
    assert.match(read('src/plugins/marketplace/marketplace.plugin.ts'), /CustomerAvatarResolver\] \}/);
    assert.equal(RATE_LIMIT_RULES.updateActiveCustomerAvatar[0].limit, 20);
});
