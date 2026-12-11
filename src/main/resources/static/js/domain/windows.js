import { purchasingPower } from './savings.js';

export function analyzeWindows(history, days, amount, price) {
    const quotes = new Map(history.filter(point => Number.isFinite(point.brl) && point.brl > 0)
        .map(point => [point.date, point.brl]));
    const result = { more: 0, fewer: 0, equal: 0, best: null, worst: null };
    for (const start of [...quotes.keys()].sort()) {
        const end = new Date(Date.parse(start) + days * 86400000).toISOString().slice(0, 10);
        if (!quotes.has(end)) continue;
        const initial = quotes.get(start);
        const final = quotes.get(end);
        const power = purchasingPower(amount, price, initial, final);
        const diff = power.bitcoinUnits - power.cashUnits;
        if (diff > 0) result.more++;
        else if (diff < 0) result.fewer++;
        else result.equal++;
        const window = { start, end, initial, final, ...power };
        // Same cash stake and product price throughout: final balance breaks ties in whole units.
        if (!result.best || power.bitcoin > result.best.bitcoin) result.best = window;
        if (!result.worst || power.bitcoin < result.worst.bitcoin) result.worst = window;
    }
    return result;
}
