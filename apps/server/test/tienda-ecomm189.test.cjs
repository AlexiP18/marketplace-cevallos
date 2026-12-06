const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { RateLimiter } = require('../src/plugins/security/rate-limit');

const src = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const req = { authorization: '', ip: '10.0.0.1' };

test('ECOMM-189: el enlace de verificación vence a los 15 minutos y el correo lo dice', () => {
    assert.match(src('vendure-config.ts'), /verificationTokenDuration: '15m'/);
    const body = fs.readFileSync(path.join(__dirname, '../static/email/templates/email-verification/body.hbs'), 'utf8');
    assert.match(body, /El enlace vence en 15 minutos\./);
    assert.match(body, /la tienda te deja pedir uno nuevo/);
});

test('ECOMM-189: pedir otro enlace de verificación tiene límite por correo y por origen', () => {
    const now = Date.now();
    const perEmail = new RateLimiter();
    for (let i = 0; i < 3; i++) perEmail.reserve('refreshCustomerVerification', { emailAddress: 'ana@x.ec' }, req, now).settle('success');
    assert.equal(perEmail.reserve('refreshCustomerVerification', { emailAddress: 'ANA@x.ec' }, req, now), null, 'el cuarto pedido del mismo correo en una hora se rechaza');
    assert.notEqual(perEmail.reserve('refreshCustomerVerification', { emailAddress: 'luis@x.ec' }, req, now), null, 'otro correo sigue pudiendo');

    const perIp = new RateLimiter();
    for (let i = 0; i < 20; i++) perIp.reserve('refreshCustomerVerification', { emailAddress: `c${i}@x.ec` }, req, now).settle('success');
    assert.equal(perIp.reserve('refreshCustomerVerification', { emailAddress: 'otro@x.ec' }, req, now), null, 'tope por origen para no probar correos en masa');
});

test('ECOMM-189: con una sesión vencida se puede pedir otro enlace de verificación', () => {
    assert.match(src('plugins/security/api/jwt-api.middleware.ts'), /'verifyCustomerAccount', 'refreshCustomerVerification'\]/);
});

test('ECOMM-189: el catálogo público muestra solo variantes con existencias registradas, y los talleres del filtro igual', () => {
    const attribute = src('plugins/footwear-catalog/services/catalog-attribute.ts');
    assert.match(attribute, /if \(input\.publicCatalog\) qb\.andWhere\(`EXISTS\(SELECT 1 FROM stock_movement sm WHERE sm\."productVariantId"=variant\.id\)`\);/);
    assert.match(src('plugins/footwear-catalog/services/public-catalog.service.ts'), /WHERE sp\.status='ACTIVE' AND EXISTS\(SELECT 1 FROM stock_movement sm WHERE sm\."productVariantId"=v\.id\) ORDER BY name/);
});

test('ECOMM-189: el avance marca cuándo aprobó el taller el comprobante, no un pago con PayPal ni un pedido cancelado', () => {
    const { proofApprovedAt, orderProgress } = require('../src/plugins/warehouse/services/order-progress');
    const at = '2026-12-05T15:00:00Z';
    assert.equal(proofApprovedAt({ state: 'PaymentSettled', proof: 'APPROVED', reviewedAt: at }), at);
    assert.equal(proofApprovedAt({ state: 'Shipped', proof: 'APPROVED', reviewedAt: at }), at, 'sigue marcada después del despacho');
    assert.equal(proofApprovedAt({ state: 'PaymentSettled', proof: null, reviewedAt: null }), null, 'PayPal no pasa por la revisión del taller');
    assert.equal(proofApprovedAt({ state: 'ArrangingPayment', proof: 'PENDING', reviewedAt: null }), null);
    assert.equal(proofApprovedAt({ state: 'Cancelled', proof: 'APPROVED', reviewedAt: at }), null);
    const progress = orderProgress([{ code: 'A', state: 'PaymentSettled', workshop: 'GUSMAR', pairs: 1, scanned: 0, proof: 'APPROVED', reviewedAt: at }]);
    assert.equal(progress.workshops[0].approvedAt, at);
    assert.match(src('plugins/marketplace/marketplace.plugin.ts'), /approvedAt: DateTime \}/);
});

test('ECOMM-189: WhatsApp de cada taller del pedido, solo si lo publica', async () => {
    const { WorkshopStorefrontService } = require('../src/plugins/multivendor/services/workshop-storefront.service');
    const queries = [];
    const service = new WorkshopStorefrontService({ getRepository: () => ({ query: async (sql, params) => { queries.push([sql, params]); return [{ channelId: 4, code: 'gusmar' }, { channelId: 5, code: 'wonderland' }]; } }) }, {});
    service.publicContact = async (_ctx, channelId) => (channelId === 4 ? { whatsapp: '593991234567' } : { whatsapp: null });
    assert.deepEqual(await service.orderWorkshopWhatsapp({}, '53'), [{ code: 'gusmar', whatsapp: '593991234567' }, { code: 'wonderland', whatsapp: null }]);
    assert.deepEqual(queries[0][1], [53]);
    assert.match(queries[0][0], /WHERE l\."orderId" = \$1/);
    assert.match(src('plugins/marketplace/marketplace.resolver.ts'), /marketplaceWorkshopWhatsapp\(@Ctx\(\) ctx: RequestContext, @Parent\(\) order: Order\) \{ return this\.storefronts\.orderWorkshopWhatsapp\(ctx, order\.id\); \}/);
});
