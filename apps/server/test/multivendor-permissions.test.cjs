const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { WarehouseUserResolver } = require('../src/plugins/multivendor/api/warehouse-user.resolver');

test('la gestión de usuarios del almacén exige UpdateSeller y no solo Authenticated', () => {
    const proto = WarehouseUserResolver.prototype;
    const methods = Object.getOwnPropertyNames(proto).filter(name => name !== 'constructor');
    assert.deepEqual(methods.sort(), ['removeWarehouseUser', 'saveWarehouseUser', 'warehouseUsers']);
    for (const name of methods) assert.deepEqual(Reflect.getMetadata('__permissions__', proto[name]), ['UpdateSeller'], name);
});
