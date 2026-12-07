const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/coupons/coupon-rules');
const { MarketplaceCheckoutResolver } = require('../src/plugins/marketplace/marketplace.resolver');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-157: código, porcentaje, productos, vencimiento y usos del cupón', () => {
    const now = new Date('2026-11-30T12:00:00Z');
    const ok = rules.validateCoupon({ code: ' feria-10 ', percent: 10, productIds: ['3', '3', '7', 'x'], endsAt: '2026-12-31T23:59:59Z', usageLimit: 20, perCustomerUsageLimit: 1 }, now);
    assert.deepEqual(ok.value, { code: 'FERIA-10', percent: 10, productIds: ['3', '7'], endsAt: new Date('2026-12-31T23:59:59Z'), usageLimit: 20, perCustomerUsageLimit: 1 });
    assert.equal(rules.validateCoupon({ code: 'AB', percent: 10, productIds: ['1'] }, now).error.includes('de 4 a 30'), true);
    assert.match(rules.validateCoupon({ code: 'FERIA', percent: 95, productIds: ['1'] }, now).error, /de 1 % a 90 %/);
    assert.match(rules.validateCoupon({ code: 'FERIA', percent: 12.5, productIds: ['1'] }, now).error, /enteros/);
    assert.match(rules.validateCoupon({ code: 'FERIA', percent: 10, productIds: [] }, now).error, /al menos un producto/);
    assert.match(rules.validateCoupon({ code: 'FERIA', percent: 10, productIds: ['1'], endsAt: '2026-11-01' }, now).error, /futura/);
    assert.match(rules.validateCoupon({ code: 'FERIA', percent: 10, productIds: ['1'], usageLimit: -2 }, now).error, /usos va de 1/);
    assert.deepEqual(rules.validateCoupon({ code: 'FERIA', percent: 10, productIds: ['1'], usageLimit: 0 }, now).value.usageLimit, null, '0 es sin límite');
    assert.deepEqual(rules.couponAction([{ code: 'products_percentage_discount', args: [{ name: 'discount', value: '25' }, { name: 'productVariantIds', value: '["4","5"]' }] }]), { percent: 25, variantIds: ['4', '5'] });
    assert.equal(rules.couponAction([{ code: 'order_percentage_discount', args: [] }]), null);
    assert.equal(rules.couponErrorMessage('COUPON_CODE_EXPIRED_ERROR'), 'El cupón ya venció.');
    assert.equal(rules.couponErrorMessage('COUPON_CODE_LIMIT_ERROR'), 'El cupón ya alcanzó su límite de usos.');
    assert.equal(rules.couponErrorMessage(undefined), 'El cupón no es válido.');
});

test('ECOMM-157: el cupón solo se cambia con la parte del taller sin pagar ni con comprobante en revisión', async () => {
    const applied = [];
    const resolver = Object.create(MarketplaceCheckoutResolver.prototype);
    let part = { channelCode: 'taller', channelId: 4, workshop: 'Wonderland', paid: false, proofStatus: null };
    Object.assign(resolver, {
        reservations: { customerCheckoutOrderId: async () => 30, customerIdOfOrder: async () => 7 },
        activeReservationDeadline: async () => new Date(),
        warehouse: { paymentInstructions: async () => [part] },
        coupons: { applyToOrder: async (_ctx, input) => { applied.push(input); return { applied: true, code: 'X' }; } },
    });
    await resolver.applyWorkshopCoupon({}, 'taller', 'FERIA-10');
    assert.deepEqual(applied[0], { aggregateId: 30, channelId: 4, workshop: 'Wonderland', code: 'FERIA-10', customerId: 7 });
    await assert.rejects(resolver.applyWorkshopCoupon({}, 'otro', 'FERIA-10'), /no tiene productos de este taller/);
    for (const change of [{ paid: true }, { proofStatus: 'PENDING' }, { proofStatus: 'APPROVED' }]) {
        part = { ...part, paid: false, proofStatus: null, ...change };
        await assert.rejects(resolver.applyWorkshopCoupon({}, 'taller', 'FERIA-10'), /ya no se puede cambiar/, JSON.stringify(change));
    }
    part = { ...part, paid: false, proofStatus: 'REJECTED' };
    await resolver.applyWorkshopCoupon({}, 'taller', 'FERIA-10');
    assert.equal(applied.length, 2, 'con el comprobante rechazado se puede volver a aplicar');
});

test('ECOMM-157: cableado del plugin, la API, el dashboard y el paso «Pago»', () => {
    const service = read('src/plugins/coupons/services/coupon.service.ts');
    assert.match(service, /actions: \[\{ code: COUPON_ACTION, arguments: \[\{ name: 'discount'/);
    assert.match(service, /JOIN product_channels_channel pc ON pc\."productId" = p\.id AND pc\."channelId" = \$2/, 'solo productos del taller');
    assert.match(service, /applyPriceAdjustments\(sellerCtx, sellerOrder, undefined, undefined, \{ recalculateShipping: false \}\)/, 'sin recalcular el envío ya repartido');
    assert.match(service, /upper\(p\."couponCode"\) = \$1 AND c\."channelId" = \$2/, 'un cupón de otro taller no se acepta');
    assert.match(read('src/plugins/marketplace/marketplace.plugin.ts'), /imports: \[PluginCommonModule, LabelingPlugin, StatisticsPlugin, WarehousePlugin, MultivendorPlugin, CouponsPlugin\]/);
    assert.match(read('src/plugins/marketplace/marketplace.plugin.ts'), /applyWorkshopCoupon\(channelCode: String!, couponCode: String!, orderCode: String\): WorkshopCouponResult!/);
    assert.match(read('src/plugins/warehouse/services/warehouse.service.ts'), /couponCodes: child\.couponCodes \?\? \[\],/);
    assert.match(read('src/migrations/1791779800000-marketplace-coupons.ts'), /FOREIGN KEY \("promotionId"\) REFERENCES "promotion"\("id"\) ON DELETE CASCADE/);
    assert.match(read('src/plugins/coupons/dashboard/coupons-page.tsx'), /path: '\/coupons'/);
    assert.match(read('src/plugins/multivendor/dashboard/superadmin-scope.ts'), /'\/coupons'/);
    const panel = fs.readFileSync(path.join(__dirname, '../../storefront/src/features/checkout/routes/steps/manual-payment-panel.tsx'), 'utf8');
    // ECOMM-191: dentro del panel de su viñeta, con la misma condición.
    assert.match(panel, /\{canSend && \(\s*<div id=\{`\$\{instruction\.channelCode\}-coupon`\} hidden=\{extra !== \"coupon\"\} data-extra-panel=\"coupon\">\s*<WorkshopCoupon instruction=\{instruction\} orderCode=\{orderCode\} onChanged=\{onCouponChanged\} \/>\s*<\/div>\s*\)\}/);
    assert.match(read('package.json'), /"test:coupons": "node test\/run-isolated\.cjs coupons\.integration\.ts"/);
});
