export function purchasingPower(amount, price, start, end) {
    if (![amount, price, start, end].every(value => Number.isFinite(value) && value > 0)) {
        throw new RangeError('Valores e cotações devem ser positivos.');
    }
    const cost = Math.round(price * 100);
    const cash = Math.round(amount * 100);
    const bitcoin = Math.round(cash * end / start);
    return {
        bitcoin: bitcoin / 100,
        cashUnits: Math.floor(cash / cost),
        bitcoinUnits: Math.floor(bitcoin / cost)
    };
}
