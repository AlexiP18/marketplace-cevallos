import test from 'node:test';
import assert from 'node:assert/strict';
import {imageShapeStyle} from '../../src/lib/image-shape.mjs';

test('ECOMM-219: una imagen con ancho y alto toma esa forma', () => {
    assert.equal(
        imageShapeStyle('<p><img src="/a.jpg" alt="Bota" width="320" height="200"></p>'),
        '<p><img src="/a.jpg" alt="Bota" width="320" height="200" style="aspect-ratio:320/200;object-fit:cover"></p>',
    );
});

test('ECOMM-219: sin las dos medidas, o con una que no es un número, la imagen queda igual', () => {
    for (const html of ['<img src="/a.jpg">', '<img src="/a.jpg" width="320">', '<img src="/a.jpg" width="50%" height="200">', '<p>320 x 200</p>', '<img width="0" height="10">']) assert.equal(imageShapeStyle(html), html);
});

test('ECOMM-219: el texto alternativo no puede cerrar la etiqueta ni inyectar medidas', () => {
    const html = '<img alt="a > b width=9 height=9 &quot;" src="/a.jpg" width="10" height="20">';
    assert.equal(imageShapeStyle(html), '<img alt="a > b width=9 height=9 &quot;" src="/a.jpg" width="10" height="20" style="aspect-ratio:10/20;object-fit:cover">');
    const noSize = '<img alt="width=&quot;9&quot; height=&quot;9&quot;" src="/a.jpg">';
    assert.equal(imageShapeStyle(noSize), noSize);
});
