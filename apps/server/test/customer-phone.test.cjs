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

function run(fieldName, input, operation = 'mutation') {
    const original = GqlExecutionContext.create;
    GqlExecutionContext.create = () => ({ getInfo: () => ({ fieldName, operation: { operation }, parentType: { name: operation === 'mutation' ? 'Mutation' : 'Query' } }), getArgs: () => ({ input }), getContext: () => ({}) });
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
    const update = { phoneNumber: '  ' };
    run('updateActiveCustomer', update);
    assert.equal(update.phoneNumber, '');
    assert.throws(() => run('registerCustomerAccount', { phoneNumber: '+1 (555) 000-0000' }), /096 264 6958/);
    assert.throws(() => run('updateActiveCustomer', { phoneNumber: '12345' }), /10 dígitos/);
});

test('no toca otras operaciones ni registros sin teléfono', () => {
    const address = { phoneNumber: '+1 555' };
    assert.equal(run('createCustomerAddress', address), true);
    assert.equal(address.phoneNumber, '+1 555');
    assert.equal(run('registerCustomerAccount', { emailAddress: 'a@b.ec' }), true);
});
