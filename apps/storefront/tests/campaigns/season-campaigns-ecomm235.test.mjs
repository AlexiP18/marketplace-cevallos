import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {campaignPrice, campaignsByWorkshop} from '../../src/features/campaigns/pricing.ts';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el precio de la campaña redondea como el carrito (ECOMM-235)', () => {
    // Vendure descuenta Math.round(-7150 × 15 %) = -1072: medio centavo queda a favor del precio.
    assert.equal(campaignPrice(7150, 15), 6078);
    assert.equal(campaignPrice(3300, 15), 2805);
    assert.equal(campaignPrice(1999, 10), 1799);
    assert.equal(campaignPrice(5000, 0), 5000);
});

test('cada taller sumado recibe el mayor descuento de las campañas vigentes (ECOMM-235)', () => {
    const campaign = (name, percent, slugs) => ({id: name, name, percent, freeShippingMinimum: null, endsAt: '2027-01-01T05:00:00Z', workshops: slugs.map(slug => ({slug, name: slug}))});
    assert.deepEqual(campaignsByWorkshop([
        campaign('Navidad', 15, ['nike', 'wonderland']),
        campaign('Fin de año', 20, ['nike']),
        campaign('Solo envío', null, ['gusmar']),
    ]), {nike: {name: 'Fin de año', percent: 20}, wonderland: {name: 'Navidad', percent: 15}});
});

test('la tienda avisa la campaña, la tarjeta muestra el precio con descuento y la ficha la explica (ECOMM-235)', () => {
    const data = read('features/campaigns/data.ts');
    assert.match(data, /activeSeasonCampaigns \{ id name percent freeShippingMinimum endsAt workshops \{ slug name \} \}/);
    assert.match(data, /cacheTag\('campaigns'\)/);
    assert.match(data, /\} catch \(error\) \{[\s\S]*return \[\];/, 'sin API, la tienda sigue sin campañas');
    const layout = read('site/locale-layout.tsx');
    assert.ok(layout.indexOf('<CampaignBanner/>') < layout.indexOf('<Navbar />'), 'el aviso va antes del encabezado fijo');
    assert.match(layout, /<Suspense fallback=\{null\}><CampaignBanner\/><\/Suspense>/);
    const card = read('features/products/components/product-card.tsx');
    assert.match(card, /<ProductCardPrice product=\{product\} discountPercent=\{campaign\?\.percent\}\/>/);
    assert.match(card, /data-card-campaign=""/);
    assert.match(card, /<span className="sr-only">\{t\('campaignBadgeLabel'/, 'la etiqueta dice el descuento y la campaña, no solo un color');
    const price = read('features/products/components/product-card-price.tsx');
    assert.match(price, /line-through/);
    assert.match(price, /\{t\('campaignRegularPrice'\)\}/);
    for (const file of ['features/products/product-grid.tsx', 'features/products/featured-products.tsx', 'features/products/components/related-products.tsx']) {
        assert.match(read(file), /campaignsByWorkshop/, file);
    }
    assert.match(read('features/products/routes/page.tsx'), /<Suspense fallback=\{null\}><ProductCampaign productSlug=\{product\.slug\} \/><\/Suspense>/);
    assert.match(read('features/checkout/routes/order-summary.tsx'), /freeShipping < shippingTotal \? 'freeShippingCoversPart'/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/campaigns/messages/${locale}.json`)).Campaigns;
        for (const key of ['bannerLabel', 'discount', 'freeShipping', 'until', 'joinedWorkshopsLabel', 'productTitle', 'productText', 'productShipping']) assert.ok(messages[key], `${locale}.${key}`);
    }
});
