export const units = {
    kg: ['kg', 1],
    g: ['kg', 0.001],
    L: ['L', 1],
    mL: ['L', 0.001],
    un: ['un', 1]
};

export function validComparison(item) {
    const { product, unit, packSize } = item;
    return (product == null || (typeof product === 'string' && product.length <= 80)) &&
        ((!unit && packSize == null) ||
         (Object.hasOwn(units, unit) && Number.isFinite(packSize) && packSize > 0 && packSize <= 1e6));
}

export function groupReceiptItems(receipt) {
    const purchase = new Map();
    for (const item of receipt.items) {
        const measured = Boolean(item.unit);
        const [unit, factor] = measured ? units[item.unit] : ['embalagem', 1];
        const name = (measured && item.product?.trim()) || item.name;
        const key = JSON.stringify([name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR'), unit]);
        const size = measured ? item.packSize * factor : null;
        const entry = purchase.get(key) ?? { name, unit, total: 0, quantity: 0, size };
        // A purchase mixing different sizes has no single package size to compare.
        if (entry.size !== size) entry.size = null;
        entry.total += item.total;
        entry.quantity += item.qty * (size ?? 1);
        purchase.set(key, entry);
    }
    return purchase;
}

export function compareProducts(receipts, from, to) {
    const groups = new Map();
    for (const receipt of receipts) {
        if ((from && receipt.date < from) || (to && receipt.date > to)) continue;
        const purchase = groupReceiptItems(receipt);
        for (const [key, entry] of purchase) {
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ name: entry.name, unit: entry.unit, date: receipt.date,
                price: entry.total / entry.quantity, btcPrice: receipt.btcPrice });
        }
    }
    for (const group of groups.values()) group.sort((a,b) => a.date.localeCompare(b.date));
    return groups;
}
