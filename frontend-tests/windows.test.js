import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWindows } from '../src/main/resources/static/js/domain/windows.js';

test('usa dias corridos exatos e classifica por unidades inteiras', () => {
    const quotes = [100, 200, 199, 100, null, 50].map((brl, i) => ({date: '2026-01-0' + (i+1), brl}));
    const result = analyzeWindows(quotes, 1, 10, 6);
    assert.deepEqual([result.more, result.fewer, result.equal], [1, 1, 1]);
    assert.equal(result.best.start, '2026-01-01');
    assert.equal(result.worst.end, '2026-01-04');
    assert.equal(analyzeWindows(quotes, 90, 10, 6).best, null);
});
