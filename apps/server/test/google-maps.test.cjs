const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { isGoogleMapsUrl } = require('../src/plugins/shared/google-maps');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');

test('solo acepta enlaces https de Google Maps (ECOMM-76)', () => {
    for (const url of ['https://maps.app.goo.gl/AbC123xyz', 'https://www.google.com/maps/place/Cevallos', 'https://google.com.ec/maps?q=-1.35,-78.61', 'https://maps.google.com/?q=Cevallos', 'https://goo.gl/maps/AbC123']) {
        assert.equal(isGoogleMapsUrl(url), true, url);
    }
    for (const url of ['http://maps.app.goo.gl/AbC', 'https://www.google.com/search?q=maps', 'https://evil.com/maps', 'https://maps.app.goo.gl.evil.com/x', 'https://user:pw@maps.google.com/', 'https://maps.google.com:8443/', 'javascript:alert(1)', 'no es url', '', 'https://goo.gl/abc']) {
        assert.equal(isGoogleMapsUrl(url), false, url);
    }
});

test('el registro y la edición del vendedor validan el enlace de Google Maps', () => {
    const service = Object.create(SellerRegistrationService.prototype);
    assert.doesNotThrow(() => service.normalizeSocialLinks({ googleMaps: 'https://maps.app.goo.gl/AbC123', website: 'https://taller.ec' }));
    assert.doesNotThrow(() => service.normalizeSocialLinks({ googleMaps: '' }));
    assert.throws(() => service.normalizeSocialLinks({ googleMaps: 'https://evil.com/maps' }), /Google Maps/);
});
