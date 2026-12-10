import test from 'node:test';
import assert from 'node:assert/strict';
import { priceBasket, periodIpca } from '../src/main/resources/static/js/domain/fixed-basket.js';

test('usa as mesmas quantidades, o último preço mensal e a interseção dos produtos', () => {
    const products = ['café','arroz','leite'].map(key => ({key,name:key,unit:'kg',quantity:2}));
    const point = (date,price,btcPrice) => ({date,price,btcPrice});
    const groups = new Map([
        ['café',[point('2026-01-01',4,100000),point('2026-01-12',5,null),point('2026-02-01',8,200000)]],
        ['arroz',[point('2026-01-05',10,100000),point('2026-02-05',10,200000)]],
        ['leite',[point('2026-02-05',99,100000)]]
    ]);
    const r = priceBasket(products,groups,['2026-01','2026-02']);
    assert.deepEqual(r.brl,[30,36]);
    assert.deepEqual(r.sats,[null,18000]);
    assert.equal(r.covered,2);
    assert.match(r.missing[0],/leite.*2026-01/);
    assert.match(r.missingQuotes[0],/café.*2026-01-12/);
});

test('IPCA composto exclui a base e exige todos os meses intermediários', () => {
    const points = [{date:'2025-12-01',percent:1},{date:'2026-01-01',percent:2}];
    assert.ok(Math.abs(periodIpca(points,'2025-11','2026-01') - 3.02) < 1e-9);
    assert.equal(periodIpca(points,'2025-10','2026-01'),null);
});
