import test from 'node:test';
import assert from 'node:assert/strict';
import { comparePair } from '../src/main/resources/static/js/domain/receipt-pair.js';

test('reprecifica a quantidade original mesmo com outra embalagem e linhas repetidas', () => {
    const coffee = (qty, total, packSize) => ({ name: 'Café', qty, total, packSize, unit: 'g' });
    const base = { items: [coffee(1, 20, 500), coffee(1, 20, 500), { name:'Pão', qty:1, total:3 }] };
    const other = { items: [coffee(3, 36, 250), { name:'Leite', qty:1, total:5 }] };
    const result = comparePair(base, other);
    assert.deepEqual([result.before, result.after, result.shared[0].delta], [4000, 4800, 800]);
    assert.equal(result.onlyBase[0].name, 'Pão');
    assert.equal(result.onlyOther[0].name, 'Leite');
});

test('mantém unidades incompatíveis fora da cesta comum', () => {
    const item = {name:'Leite', qty:1, total:5};
    const result = comparePair({items:[item]}, {items:[{...item, unit:'L', packSize:1}]});
    assert.equal(result.shared.length, 0);
    assert.equal(result.onlyBase.length, 1);
    assert.equal(result.onlyOther.length, 1);
});
