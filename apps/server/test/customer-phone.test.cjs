const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { GqlExecutionContext } = require('@nestjs/graphql');
const { formatEcuadorMobile } = require('../src/plugins/shared/ecuador-mobile');
const { CustomerPhoneInterceptor } = require('../src/plugins/marketplace/customer-phone.interceptor');

test('normaliza celulares de Ecuador y rechaza otros formatos', () => {
    assert.equal(formatEcuadorMobile('0962646958'), '096 264 6958');
    assert.equal(formatEcuadorMobile(' 096 264 6958 '), '096 264 6958');
    assert.equal(formatEcuadorMobile('096-264-6958'), '096 264 6958');
    for (const value of ['', '096264695', '09626469581', '0262646958', '+593 96 264 6958', '096 264 695a', '+1 (555) 000-0000']) assert.equal(formatEcuadorMobile(value), null, value);
});

function run(fieldName, input, operation = 'mutation', api = 'shop') {
    const original = GqlExecutionContext.create;
    const schema = { getMutationType: () => ({ getFields: () => (api === 'shop' ? { registerCustomerAccount: {} } : { createCustomer: {} }) }) };
    GqlExecutionContext.create = () => ({ getInfo: () => ({ fieldName, schema, operation: { operation }, parentType: { name: operation === 'mutation' ? 'Mutation' : 'Query' } }), getArgs: () => ({ input }), getContext: () => ({}) });
    let handled = false;
    try {
        new CustomerPhoneInterceptor().intercept({ getType: () => 'graphql' }, { handle: () => { handled = true; } });
    } finally { GqlExecutionContext.create = original; }
    return handled;
}

test('registro y actualización del cliente guardan el celular con formato o lo rechazan', () => {
    const registration = { emailAddress: 'a@b.ec', phoneNumber: '0962646958' };
    assert.equal(run('registerCustomerAccount', registration), true);
    assert.equal(registration.phoneNumber, '096 264 6958');
    assert.throws(() => run('registerCustomerAccount', { phoneNumber: '+1 (555) 000-0000' }), /096 264 6958/);
    // Vendure 3.7 llama updateCustomer a la actualización de la cuenta en la Shop API (ECOMM-82).
    const update = { phoneNumber: '0962646958' };
    run('updateCustomer', update);
    assert.equal(update.phoneNumber, '096 264 6958');
    assert.throws(() => run('updateCustomer', { phoneNumber: '12345' }), /10 dígitos/);
    assert.throws(() => run('updateActiveCustomer', { phoneNumber: '12345' }), /10 dígitos/);
});

test('el celular es obligatorio al registrarse y no se puede borrar (ECOMM-82)', () => {
    assert.throws(() => run('registerCustomerAccount', { emailAddress: 'a@b.ec' }), /obligatorio/);
    assert.throws(() => run('registerCustomerAccount', { emailAddress: 'a@b.ec', phoneNumber: '  ' }), /obligatorio/);
    assert.throws(() => run('updateCustomer', { phoneNumber: '' }), /obligatorio/);
    assert.equal(run('updateCustomer', { firstName: 'Ana' }), true, 'actualizar otros datos no exige reenviar el celular');
});

test('la cédula o el RUC se guardan sin separadores y se rechazan si no son válidos (ECOMM-82)', () => {
    const registration = { phoneNumber: '0962646958', customFields: { identificacion: ' 17-1003406-5 ' } };
    run('registerCustomerAccount', registration);
    assert.equal(registration.customFields.identificacion, '1710034065');
    const cleared = { customFields: { identificacion: '  ' } };
    run('updateCustomer', cleared);
    assert.equal(cleared.customFields.identificacion, null);
    assert.throws(() => run('registerCustomerAccount', { phoneNumber: '0962646958', customFields: { identificacion: '1710034064' } }), /dígito verificador/);
    assert.throws(() => run('updateCustomer', { customFields: { identificacion: '9910034065' } }), /provincia/);
});

test('no toca otras operaciones ni la Admin API', () => {
    const address = { phoneNumber: '+1 555' };
    assert.equal(run('createCustomerAddress', address), true);
    assert.equal(address.phoneNumber, '+1 555');
    const admin = { id: '3', phoneNumber: '+1 555', customFields: { identificacion: ' 17-1003406-5 ' } };
    assert.equal(run('updateCustomer', admin, 'mutation', 'admin'), true);
    assert.deepEqual(admin, { id: '3', phoneNumber: '+1 555', customFields: { identificacion: ' 17-1003406-5 ' } });
});
