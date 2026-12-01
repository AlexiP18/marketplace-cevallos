const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const rules = require('../src/plugins/support/support-rules');
const { SupportService } = require('../src/plugins/support/services/support.service');
const { SupportContact } = require('../src/plugins/support/entities/support.entity');
const { ShopSupportResolver, AdminSupportResolver } = require('../src/plugins/support/api/support.resolver');
const { SupportCenter1791777500000 } = require('../src/migrations/1791777500000-support-center');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('valida preguntas y contactos de soporte (ECOMM-85)', () => {
    assert.deepEqual(rules.validateFaqInput({ audience: 'SELLER', category: '  Cobros  ', question: ' ¿Cómo  cobro? ', answer: 'Con PayPal.\r\n\r\n\r\nO con QR.' }).value,
        { audience: 'SELLER', category: 'Cobros', question: '¿Cómo cobro?', answer: 'Con PayPal.\n\nO con QR.', published: true });
    assert.equal(rules.validateFaqInput({ audience: 'BUYER', question: '¿Qué tal?', answer: 'Respuesta larga.' }).value.category, 'General');
    assert.equal(rules.validateFaqInput({ audience: 'BUYER', question: '¿Qué tal?', answer: 'Respuesta larga.', published: false }).value.published, false);
    assert.match(rules.validateFaqInput({ audience: 'ADMIN', question: '¿Qué tal?', answer: 'Respuesta larga.' }).error, /compradores o para talleres/);
    assert.match(rules.validateFaqInput({ audience: 'BUYER', question: '¿?', answer: 'Respuesta larga.' }).error, /pregunta/);
    assert.match(rules.validateFaqInput({ audience: 'BUYER', question: '¿Qué tal?', answer: 'corta' }).error, /respuesta/);
    assert.match(rules.validateFaqInput({ audience: 'BUYER', category: 'x'.repeat(61), question: '¿Qué tal?', answer: 'Respuesta larga.' }).error, /tema/);

    assert.deepEqual(rules.validateContactInput({ email: ' Soporte@CalzArte.ec ', phone: '(03) 274-1234', whatsapp: '0962646958', hours: ' Lunes a viernes, 08:00 a 17:00 ' }).value,
        { email: 'soporte@calzarte.ec', phone: '03 274 1234', whatsapp: '096 264 6958', hours: 'Lunes a viernes, 08:00 a 17:00' });
    assert.deepEqual(rules.validateContactInput({ email: '', phone: '  ', whatsapp: null, hours: '' }).value, { email: null, phone: null, whatsapp: null, hours: null });
    assert.equal(rules.validateContactInput({ phone: '0962646958' }).value.phone, '096 264 6958', 'el teléfono también puede ser celular');
    assert.match(rules.validateContactInput({ email: 'soporte@' }).error, /correo/);
    assert.match(rules.validateContactInput({ phone: '0123' }).error, /teléfono/);
    assert.match(rules.validateContactInput({ phone: '0812345678' }).error, /teléfono/, 'no es celular ni fijo de provincia 02 a 07');
    assert.match(rules.validateContactInput({ whatsapp: '032741234' }).error, /WhatsApp/, 'un fijo no tiene WhatsApp');
    assert.match(rules.validateContactInput({ hours: 'x'.repeat(201) }).error, /horario/);
    assert.equal(rules.hasSupportContact({ hours: 'Lunes' }), false, 'solo el horario no es un contacto');
    assert.equal(rules.hasSupportContact({ whatsapp: '096 264 6958' }), true);
});

/** Repositorio en memoria de preguntas y del contacto. */
function fakeService(faqs = []) {
    const store = faqs.map(faq => ({ ...faq }));
    let contact = null;
    let nextId = 100;
    const sorted = list => [...list].sort((a, b) => (a.position - b.position) || (a.id - b.id));
    const faqRepo = {
        find: async ({ where = {} } = {}) => sorted(store.filter(faq => Object.entries(where).every(([key, value]) => faq[key] === value))),
        findOne: async ({ where, order }) => {
            const matches = store.filter(faq => Object.entries(where).every(([key, value]) => String(faq[key]) === String(value)));
            return (order?.position === 'DESC' ? sorted(matches).reverse() : matches)[0] ?? null;
        },
        count: async () => store.length,
        save: async value => {
            for (const item of [value].flat()) {
                if (item.id == null) item.id = nextId++;
                const index = store.findIndex(faq => faq.id === item.id);
                if (index >= 0) store[index] = { ...store[index], ...item }; else store.push({ ...item });
            }
            return value;
        },
        remove: async value => { store.splice(store.findIndex(faq => faq.id === value.id), 1); },
    };
    const contactRepo = { findOne: async () => contact, save: async value => { contact = { ...value }; return value; } };
    const connection = { getRepository: (_ctx, entity) => (entity === SupportContact ? contactRepo : faqRepo) };
    return { service: new SupportService(connection), store, contact: () => contact };
}
const superadmin = { userHasAllPermissions: () => true };
const seller = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
const faq = (id, audience, position, published = true) => ({ id, audience, category: 'General', question: `Pregunta ${id}`, answer: 'Respuesta de prueba.', position, published });

test('la tienda y los almacenes solo ven preguntas publicadas de su público, en orden', async () => {
    const { service } = fakeService([faq(1, 'BUYER', 20), faq(2, 'BUYER', 10), faq(3, 'BUYER', 30, false), faq(4, 'SELLER', 10)]);
    assert.deepEqual((await service.publishedFaqs({}, 'BUYER')).map(item => item.id), [2, 1]);
    assert.deepEqual((await service.publishedFaqs({}, 'SELLER')).map(item => item.id), [4]);
    await assert.rejects(service.publishedFaqs({}, 'ADMIN'), /Público de ayuda inválido/);
});

test('solo el superadministrador crea, edita, ordena y borra preguntas', async () => {
    const { service, store } = fakeService([faq(1, 'BUYER', 10), faq(2, 'BUYER', 20), faq(3, 'SELLER', 10)]);
    const input = { audience: 'BUYER', category: 'Pagos', question: '¿Cómo pago?', answer: 'Con PayPal o QR.' };
    for (const action of [() => service.createFaq(seller, input), () => service.updateFaq(seller, 1, input), () => service.deleteFaq(seller, 1), () => service.moveFaq(seller, 1, 'DOWN'), () => service.allFaqs(seller), () => service.updateContact(seller, {})]) {
        await assert.rejects(action(), /not currently authorized|Forbidden/i);
    }
    const created = await service.createFaq(superadmin, input);
    assert.equal(created.position, 30, 'va al final de su público');
    await assert.rejects(service.createFaq(superadmin, { ...input, answer: 'no' }), /respuesta/);
    await service.moveFaq(superadmin, created.id, 'UP');
    assert.deepEqual((await service.publishedFaqs({}, 'BUYER')).map(item => item.id), [1, created.id, 2]);
    await service.moveFaq(superadmin, 1, 'UP');
    assert.deepEqual((await service.publishedFaqs({}, 'BUYER')).map(item => item.id), [1, created.id, 2], 'la primera no sube más');
    const moved = await service.updateFaq(superadmin, 2, { ...input, audience: 'SELLER', published: false });
    assert.deepEqual([moved.audience, moved.position, moved.published], ['SELLER', 20, false], 'al cambiar de público va al final');
    assert.equal(await service.deleteFaq(superadmin, 1), true);
    assert.equal(store.some(item => item.id === 1), false);
    await assert.rejects(service.deleteFaq(superadmin, 999), /ya no existe/);
});

test('los contactos se guardan en una sola fila y la tienda no los ve si están vacíos', async () => {
    const { service, contact } = fakeService();
    assert.equal(await service.publicContact({}), null);
    await assert.rejects(service.updateContact(superadmin, { email: 'no-es-correo' }), /correo/);
    await service.updateContact(superadmin, { email: 'soporte@calzarte.ec', whatsapp: '0962646958', hours: 'Lunes a viernes, 08:00 a 17:00' });
    assert.deepEqual([contact().id, contact().email, contact().whatsapp, contact().phone], [1, 'soporte@calzarte.ec', '096 264 6958', null]);
    assert.equal((await service.publicContact({})).email, 'soporte@calzarte.ec');
    await service.updateContact(superadmin, { email: '', whatsapp: '', hours: 'Lunes, 08:00 a 12:00' });
    assert.equal(await service.publicContact({}), null);
});

test('la tienda lee sin sesión, los administradores leen y solo el superadministrador modifica', () => {
    const permissions = (resolver, name) => Reflect.getMetadata('__permissions__', resolver.prototype[name]);
    for (const name of ['supportFaqs', 'supportContact']) assert.deepEqual(permissions(ShopSupportResolver, name), ['Public'], name);
    for (const name of ['supportFaqs', 'supportContact']) assert.deepEqual(permissions(AdminSupportResolver, name), ['SuperAdmin'], `${name}: ECOMM-139, los almacenes no ven la ayuda`);
    for (const name of ['supportFaqList', 'createSupportFaq', 'updateSupportFaq', 'deleteSupportFaq', 'moveSupportFaq', 'updateSupportContact']) {
        assert.deepEqual(permissions(AdminSupportResolver, name), ['SuperAdmin'], name);
    }
    assert.match(read('src/vendure-config.ts'), /SupportPlugin,/);
    assert.match(read('src/plugins/multivendor/dashboard/superadmin-scope.ts'), /'\/support'\]/);
    const dashboardConfig = read('tsconfig.dashboard.json');
    for (const file of ['src/plugins/support/support-rules.ts', 'src/plugins/shared/ecuador-mobile.ts']) assert.ok(dashboardConfig.includes(`"${file}"`), file);
});

test('la migración crea las tablas y carga preguntas iniciales válidas', async () => {
    const queries = [];
    await new SupportCenter1791777500000().up({ query: async (sql, params) => { queries.push({ sql, params }); } });
    assert.match(queries[0].sql, /CREATE TABLE "support_faq"[\s\S]*CHECK \("audience" IN \('BUYER', 'SELLER'\)\)/);
    assert.match(queries[2].sql, /CREATE TABLE "support_contact"[\s\S]*CHECK \("id" = 1\)/);
    const inserts = queries.filter(entry => entry.sql.startsWith('INSERT INTO "support_faq"'));
    assert.deepEqual([inserts.filter(entry => entry.params[0] === 'BUYER').length, inserts.filter(entry => entry.params[0] === 'SELLER').length], [10, 8]);
    for (const { params: [audience, category, question, answer] } of inserts) {
        assert.equal(rules.validateFaqInput({ audience, category, question, answer }).error, undefined, question);
    }
    assert.deepEqual(inserts.filter(entry => entry.params[0] === 'SELLER').map(entry => entry.params[4]), [10, 20, 30, 40, 50, 60, 70, 80]);
    assert.equal(read('src/migrations/1791777500000-support-center.ts').match(/^export /gm).length, 1);
});
