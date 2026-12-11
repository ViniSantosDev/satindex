import test from 'node:test';
import assert from 'node:assert/strict';
import { purchasingPower } from '../src/main/resources/static/js/domain/savings.js';

test('compara o saldo em alta, queda e empate usando unidades inteiras', () => {
    assert.deepEqual(purchasingPower(1000, 500, 100000, 350000), {bitcoin:3500, cashUnits:2, bitcoinUnits:7});
    assert.equal(purchasingPower(1000, 500, 100000, 49000).bitcoinUnits, 0);
    assert.equal(purchasingPower(1.2, 0.1, 100, 100).bitcoinUnits, 12);
    assert.throws(() => purchasingPower(1000, 500, 0, 100), RangeError);
});
