import { $, money, today } from '../shared/ui.js';
import { market, refreshMarket } from '../services/market-service.js';
import { purchasingPower } from '../domain/savings.js';

const form = $('savingsForm');
const date = $('savingsDate');
const result = $('savingsResult');
const yesterday = new Date(today() + 'T00:00:00Z');
yesterday.setUTCDate(yesterday.getUTCDate() - 1);
date.max = yesterday.toISOString().slice(0, 10);
let request = 0;

async function historicalPrice(day) {
    const cached = market.history.find(point => point.date === day);
    if (cached?.brl > 0) return cached.brl;
    const response = await fetch('/api/market/btc/history?' + new URLSearchParams({ date: day }), {
        signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.date !== day || data.currency !== 'BRL') throw new Error();
    return data.btcPrice;
}

form.addEventListener('input', () => {
    request++;
    result.textContent = '';
});

form.addEventListener('submit', async event => {
    event.preventDefault();
    const current = ++request;
    const day = date.value;
    const amount = $('savingsAmount').valueAsNumber;
    const product = $('savingsProduct').value.trim();
    const price = $('savingsPrice').valueAsNumber;
    if (!product) {
        result.textContent = 'Informe o nome do produto.';
        return;
    }
    result.textContent = 'Consultando cotações…';
    try {
        if (!market) await refreshMarket();
        const start = await historicalPrice(day);
        if (current !== request) return;
        const { bitcoin, cashUnits, bitcoinUnits } = purchasingPower(amount, price, start, market.price);
        const updated = new Date(market.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
        const difference = bitcoinUnits - cashUnits;
        const summary = difference === 0 ? 'Os dois saldos comprariam a mesma quantidade.' :
            'Com bitcoin, você compraria ' + Math.abs(difference) + (Math.abs(difference) === 1 ? ' unidade' : ' unidades') +
            (difference > 0 ? ' a mais.' : ' a menos.');
        result.textContent = product + ' — Com ' + money(amount) + ' guardados em reais, daria para comprar ' +
            cashUnits + ' un. Em bitcoin, o saldo equivaleria a ' + money(bitcoin) + ' (' + bitcoinUnits + ' un.). ' +
            summary + ' BTC em ' + day.split('-').reverse().join('/') + ' a ' + money(start) +
            ' e em ' + updated + ' (Brasília) a ' + money(market.price) + (market.stale ? ' (cotação desatualizada).' : '.');
    } catch {
        if (current === request) result.textContent = 'Cotação indisponível. Tente outra data ou consulte novamente mais tarde.';
    }
});
import './windows.js';
