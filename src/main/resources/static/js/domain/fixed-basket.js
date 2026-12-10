// Os grupos de compareProducts já estão ordenados pela data da compra.
export function priceBasket(products, groups, months) {
    const brl = [0, 0];
    const sats = [0, 0];
    const missing = [];
    const missingQuotes = [];
    let covered = 0;
    for (const product of products) {
        const history = groups.get(product.key) ?? [];
        const prices = months.map(month => history.findLast(point => point.date.startsWith(month + '-')));
        const label = product.name + ' / ' + product.unit;
        if (prices.some(point => !point)) {
            missing.push(label + ' (' + months.filter((_, i) => !prices[i]).join(', ') + ')');
            continue;
        }
        covered++;
        prices.forEach((point, i) => {
            const cost = point.price * product.quantity;
            brl[i] += cost;
            if (point.btcPrice > 0) {
                if (sats[i] !== null) sats[i] += cost * 1e8 / point.btcPrice;
            }
            else {
                sats[i] = null;
                missingQuotes.push(label + ' (' + point.date + ')');
            }
        });
    }
    return { brl, sats, missing, missingQuotes, covered };
}

// O mês-base já está incorporado ao nível de preços de partida.
export function periodIpca(points, from, to) {
    const rates = new Map(points.map(p => [p.date.slice(0, 7), p.percent]));
    const date = new Date(from + '-01T00:00:00Z');
    let factor = 1;
    while (date.toISOString().slice(0, 7) < to) {
        date.setUTCMonth(date.getUTCMonth() + 1);
        const rate = rates.get(date.toISOString().slice(0, 7));
        if (!Number.isFinite(rate)) return null;
        factor *= 1 + rate / 100;
    }
    return (factor - 1) * 100;
}
