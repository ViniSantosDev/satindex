import test from 'node:test';
import assert from 'node:assert/strict';
import { detectShrinkage } from '../src/main/resources/static/js/domain/shrinkage.js';

const coffee = (packSize, total, qty = 1, unit = 'g') =>
    ({name: 'Café ' + packSize, product: 'Café', packSize, total, qty, unit});
const first = {date: '2025-01-01', items: [coffee(0.5, 40, 2, 'kg')]};
const later = (...items) => ({date: '2025-02-01', items});

test('identifica redução de 20% e alta de 25% mesmo em ordem inversa', () => {
    const [alert] = detectShrinkage(later(coffee(400, 20)), first);
    assert.equal(Math.round(alert.reduction), 20);
    assert.equal(alert.increase, 25);
});

test('evita falso alerta por quantidade, preço proporcional, unidade ou tamanhos mistos', () => {
    for (const note of [later(coffee(500, 21)), later(coffee(400, 16)), later(coffee(400, 20, 1, 'mL')),
        later(coffee(400, 20), coffee(350, 20)), first]) {
        assert.deepEqual(detectShrinkage(first, note), []);
    }
});
