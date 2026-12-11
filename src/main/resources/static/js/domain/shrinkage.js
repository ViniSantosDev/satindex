import { groupReceiptItems } from './product-comparison.js';

export function detectShrinkage(first, second) {
    if (first.date === second.date) return [];
    const [older, newer] = first.date < second.date ? [first, second] : [second, first];
    const later = groupReceiptItems(newer);
    const alerts = [];
    for (const [key, previous] of groupReceiptItems(older)) {
        const current = later.get(key);
        if (!previous.size || !current?.size) continue;
        const reduction = 1 - current.size / previous.size;
        const increase = (current.total / current.quantity) / (previous.total / previous.quantity) - 1;
        if (reduction < 0.00005 || increase < 0.00005) continue;
        alerts.push({
            name: previous.name, unit: previous.unit, from: previous.size, to: current.size,
            reduction: reduction * 100, increase: increase * 100
        });
    }
    return alerts;
}
