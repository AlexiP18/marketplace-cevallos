const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { validateEcuadorId, ecuadorIdError, cleanEcuadorId } = require('../src/plugins/shared/ecuador-id');
const rules = require('../src/plugins/marketplace/wholesale-rules');
const { WholesalePurchaseService } = require('../src/plugins/marketplace/wholesale-purchase.service');
const { customerIdentityFields } = require('../src/plugins/marketplace/customer-identity');
const { CustomerIdentity1791777400000 } = require('../src/migrations/1791777400000-customer-identity');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('valida cédulas de 10 dígitos y RUC de 13 con provincia y dígito verificador (ECOMM-82)', () => {
    assert.deepEqual(validateEcuadorId('1710034065'), { valid: true, kind: 'cedula', value: '1710034065' });
    assert.deepEqual(validateEcuadorId('17-1003406-5'), { valid: true, kind: 'cedula', value: '1710034065' });
    assert.equal(validateEcuadorId('1710034065001').kind, 'ruc', 'persona natural');
    assert.equal(validateEcuadorId('1790011674001').kind, 'ruc', 'sociedad privada');
    assert.equal(validateEcuadorId('1760001550001').kind, 'ruc', 'entidad pública');
    assert.equal(validateEcuadorId('3010034068').valid, true, 'provincia 30: ecuatorianos en el exterior');
    const errors = value => validateEcuadorId(value).error;
    assert.equal(errors('171003406'), 'format');
    assert.equal(errors('17100340650'), 'format');
    assert.equal(errors('17100340AB'), 'format');
    assert.equal(errors(1710034065), 'format');
    assert.equal(errors('2510034065'), 'province');
    assert.equal(errors('0010034065'), 'province');
    assert.equal(errors('1770034065'), 'thirdDigit');
    assert.equal(errors('1780034065001'), 'thirdDigit');
    assert.equal(errors('1710034064'), 'verifier');
    assert.equal(errors('1790011675001'), 'verifier');
    assert.equal(errors('1710034065000'), 'establishment');
    assert.equal(errors('1760001550000'), 'establishment');
    assert.equal(cleanEcuadorId(' 17.100 340-65 '), '1710034065');
    assert.equal(ecuadorIdError(''), undefined, 'vacío: el campo es opcional');
    assert.equal(ecuadorIdError(null), undefined);
    assert.match(ecuadorIdError('1710034064'), /Cédula o RUC no válido\. El dígito verificador/);
});

test('el cliente tiene la cédula o el RUC y la línea mayorista solo la marca el servidor', () => {
    const [identity] = customerIdentityFields.Customer;
    assert.equal(identity.name, 'identificacion');
    assert.equal(identity.public, true);
    assert.equal(identity.readonly, false);
    assert.equal(identity.validate('1710034065'), undefined);
    assert.match(identity.validate('1710034064'), /dígito verificador/);
    const [line] = customerIdentityFields.OrderLine;
    assert.deepEqual([line.name, line.type, line.public, line.readonly, line.defaultValue], ['curvaMayorista', 'boolean', false, true, false]);
    const plugin = read('src/plugins/marketplace/marketplace.plugin.ts');
    assert.match(plugin, /for \(const entity of \['Customer', 'OrderLine'\] as const\)/);
    assert.match(plugin, /addWholesaleItemsToOrder\(inputs: \[AddItemInput!\]!\): UpdateMultipleOrderItemsResult!/);
});

test('una curva tiene variantes distintas de 1 a 12 pares que suman 6 o 12', () => {
    assert.equal(rules.curveError([{ productVariantId: '1', quantity: 3 }, { productVariantId: '2', quantity: 3 }]), null);
    assert.equal(rules.curveError([{ productVariantId: '1', quantity: 12 }]), null);
    assert.match(rules.curveError([{ productVariantId: '1', quantity: 5 }]), /6 o 12/);
    assert.match(rules.curveError([{ productVariantId: '1', quantity: 3 }, { productVariantId: '1', quantity: 3 }]), /distinta/);
    assert.match(rules.curveError([{ productVariantId: 'x', quantity: 6 }]), /distinta/);
    assert.match(rules.curveError([{ productVariantId: '1', quantity: 13 }]), /1 a 12 pares/);
    assert.match(rules.curveError([]), /1 a 12 tallas/);
    assert.match(rules.curveError(Array.from({ length: 13 }, (_, index) => ({ productVariantId: String(index + 1), quantity: 1 }))), /1 a 12 tallas/);
    assert.equal(rules.hasWholesaleLines({ lines: [{ quantity: 1, customFields: { curvaMayorista: false } }] }), false);
    assert.equal(rules.hasWholesaleLines({ lines: [{ quantity: 0, customFields: { curvaMayorista: true } }] }), false);
    assert.equal(rules.hasWholesaleLines({ lines: [{ quantity: 6, customFields: { curvaMayorista: true } }] }), true);
});

function fakeService({ identificacion = null, lines = [] } = {}) {
    const added = [];
    const customer = { id: 5, customFields: { identificacion } };
    const order = { id: 25, lines, customer };
    const service = new WholesalePurchaseService(
        { getRepository: () => ({ findOne: async ({ where, relations }) => (assert.deepEqual(relations, ['lines', 'customer']), String(where.id) === '25' ? order : null) }) },
        { findOneByUserId: async (_ctx, userId) => (userId === 'u-paola' ? customer : null) },
        { getActiveOrder: async (_ctx, _input, create) => (assert.equal(create, true), order) },
        { addItemsToOrder: async (_ctx, orderId, items) => (added.push({ orderId, items }), { order, errorResults: [] }) },
    );
    return { service, added };
}
const ctx = (userId = 'u-paola') => ({ activeUserId: userId ?? undefined, session: { activeOrderId: '25' } });
const curve = [{ productVariantId: '41', quantity: 3 }, { productVariantId: '42', quantity: 3 }];

test('solo con cédula o RUC válidos se agrega la curva, marcada como mayorista', async () => {
    const withoutId = fakeService();
    await assert.rejects(withoutId.service.addCurve(ctx(), curve), new RegExp(rules.WHOLESALE_ID_REQUIRED));
    assert.equal(withoutId.added.length, 0);
    await assert.rejects(fakeService({ identificacion: '1710034064' }).service.addCurve(ctx(), curve), /cédula o RUC/, 'una identificación guardada inválida tampoco sirve');
    await assert.rejects(fakeService().service.addCurve(ctx(null), curve), /not currently authorized|Forbidden/i);
    await assert.rejects(fakeService({ identificacion: '1710034065' }).service.addCurve(ctx(), [{ productVariantId: '41', quantity: 5 }]), /6 o 12/);

    const { service, added } = fakeService({ identificacion: '1710034065' });
    await service.addCurve(ctx(), [{ ...curve[0], customFields: { curvaMayorista: false } }, curve[1]]);
    assert.deepEqual(added, [{ orderId: 25, items: [
        { productVariantId: '41', quantity: 3, customFields: { curvaMayorista: true } },
        { productVariantId: '42', quantity: 3, customFields: { curvaMayorista: true } },
    ] }], 'el cliente no puede quitar la marca');
});

test('un carrito con curvas no se confirma sin cédula o RUC; uno al detal sí', async () => {
    const wholesale = [{ quantity: 6, customFields: { curvaMayorista: true } }];
    await assert.rejects(fakeService({ lines: wholesale }).service.assertCheckoutAllowed(ctx()), /cédula o RUC/);
    await fakeService({ lines: wholesale, identificacion: '1790011674001' }).service.assertCheckoutAllowed(ctx());
    await fakeService({ lines: [{ quantity: 1, customFields: { curvaMayorista: false } }] }).service.assertCheckoutAllowed(ctx());
    await fakeService().service.assertCheckoutAllowed({ session: {} });
    const resolver = read('src/plugins/marketplace/marketplace.resolver.ts');
    assert.match(resolver, /await this\.wholesale\.assertCheckoutAllowed\(ctx\);\s*return this\.reservations\.enqueue\(ctx\);/);
    assert.match(resolver, /@Transaction\(\) @Allow\(Permission\.UpdateOrder, Permission\.Owner\) @Mutation\(\)\s*addWholesaleItemsToOrder/);
    assert.match(read('src/plugins/marketplace/checkout-hold.interceptor.ts'), /'addItemToOrder','addItemsToOrder','addWholesaleItemsToOrder'/, 'el carrito reservado no admite curvas nuevas');
});

test('la migración agrega la columna de identificación y la marca de línea mayorista', async () => {
    const queries = [];
    const runner = { query: async sql => { queries.push(sql); } };
    await new CustomerIdentity1791777400000().up(runner);
    assert.match(queries[0], /ALTER TABLE customer ADD COLUMN IF NOT EXISTS "customFieldsIdentificacion" varchar\(255\)/);
    assert.match(queries[1], /ALTER TABLE order_line ADD COLUMN IF NOT EXISTS "customFieldsCurvamayorista" boolean NOT NULL DEFAULT false/);
    await new CustomerIdentity1791777400000().down(runner);
    assert.match(queries.at(-1), /DROP COLUMN IF EXISTS "customFieldsIdentificacion"/);
    assert.equal(read('src/migrations/1791777400000-customer-identity.ts').match(/^export /gm).length, 1);
});
