import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProducts, validComparison } from '../src/main/resources/static/js/domain/product-comparison.js';

const item = { name: 'CAFE 500', product: 'Café', unit: 'g', packSize: 500, qty: 2, total: 30 };
const first = { date: '2026-01-01', btcPrice: 250000, items: [item] };
const last = { date: '2026-02-01', btcPrice: null, items: [
    { ...item, name: 'Cafe 1kg', unit: 'kg', packSize: 1, qty: 1, total: 35 },
    { ...item, name: 'Cafe 1kg', unit: 'kg', packSize: 1, qty: 1, total: 39 }
] };

test('reúne aliases por kg e calcula preço ponderado por compra', () => {
    const [group] = compareProducts([last, first]).values();
    assert.deepEqual(group.map(p => [p.date, p.price, p.btcPrice]), [
        [first.date, 30, 250000], [last.date, 37, null]
    ]);
    assert.equal(compareProducts([first,last],last.date,last.date).values().next().value.length,1);
});

test('separa unidades incompatíveis e embalagens antigas', () => {
    const legacy = { name: 'Café', qty: 1, total: 12 };
    const groups = compareProducts([{ ...first, items: [legacy, item,
        {...item,unit:'un'}, {...item,unit:'mL',packSize:500}] }]);
    assert.equal(groups.size,4);
    assert.equal(validComparison(legacy),true);
    assert.equal(validComparison({...item,unit:'outro'}),false);
    assert.equal(validComparison({...item,packSize:0}),false);
});
