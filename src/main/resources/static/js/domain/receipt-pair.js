import { groupReceiptItems } from './product-comparison.js';

export function comparePair(base, other) {
    const first = groupReceiptItems(base);
    const second = groupReceiptItems(other);
    const shared = [];
    const onlyBase = [];
    const onlyOther = [];
    let before = 0;
    let after = 0;
    for (const [key, item] of first) {
        const match = second.get(key);
        if (!match) {
            onlyBase.push(item);
            continue;
        }
        const oldCents = Math.round(item.total * 100);
        const newCents = Math.round(match.total / match.quantity * item.quantity * 100);
        before += oldCents;
        after += newCents;
        shared.push({ ...item, oldCents, newCents, delta: newCents - oldCents });
    }
    for (const [key, item] of second) {
        if (!first.has(key)) onlyOther.push(item);
    }
    shared.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    return { shared, onlyBase, onlyOther, before, after };
}
