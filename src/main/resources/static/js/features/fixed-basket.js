import { $, money, pct, change, cell, button, fmt } from '../shared/ui.js';
import { market } from '../services/market-service.js';
import { compareProducts } from '../domain/product-comparison.js';
import { priceBasket, periodIpca } from '../domain/fixed-basket.js';

const storageKey = 'satindex-fixed-basket-v1';
let products = [];
let groups = new Map();
try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    products = saved.filter(p => p && typeof p.key === 'string' && typeof p.name === 'string' &&
        typeof p.unit === 'string' && Number.isFinite(p.quantity) && p.quantity > 0);
} catch {
    $('basketNotice').textContent = 'Não foi possível carregar a composição da cesta.';
}

function save(next) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
        $('basketNotice').textContent = 'Falha ao salvar a composição neste navegador.';
        return;
    }
    products = next;
    $('basketNotice').textContent = '';
    render();
}

function render() {
    const rows = $('basketRows');
    rows.replaceChildren();
    for (const product of products) {
        const tr = document.createElement('tr');
        cell(tr, product.name);
        cell(tr, product.quantity.toLocaleString('pt-BR') + ' ' + product.unit);
        button(cell(tr, ''), 'Remover', () => save(products.filter(p => p.key !== product.key)));
        rows.append(tr);
    }
    const from = $('basketBase').value;
    const to = $('basketEnd').value;
    const out = $('basketResult');
    out.replaceChildren();
    $('workResult').textContent = 'Selecione uma cesta com preços nos dois meses.';
    if (!products.length || !from || !to || from >= to) {
        out.textContent = products.length ? 'Selecione um mês final posterior ao mês-base.' : 'Adicione produtos das suas notas para comparar.';
        return;
    }
    const result = priceBasket(products, groups, [from, to]);
    function line(text) {
        const p = document.createElement('p');
        p.textContent = text;
        out.append(p);
    }
    line('Cobertura de preços: ' + result.covered + ' de ' + products.length + ' produtos nos dois meses.');
    if (result.missing.length) line('Sem preço comparável: ' + result.missing.join('; '));
    if (result.covered) {
        const [a, b] = result.brl;
        showWorkHours(a, b, result.covered, products.length);
        const label = result.covered === products.length ? 'Cesta em reais' : 'Subtotal dos produtos comparáveis';
        line(label + ': ' + money(a) + ' → ' + money(b) + ' (' + pct(change(a,b)) + ')');
        line('Custo em sats dos produtos comparáveis: ' + result.sats.map(fmt).join(' → '));
        if (result.missingQuotes.length) line('Sem cotação BTC: ' + result.missingQuotes.join('; '));
    }
    const ipca = periodIpca(market?.ipca ?? [], from, to);
    line('IPCA de referência no período: ' + (ipca === null ? 'série mensal incompleta' : pct(ipca)));
}

$('basketAdd').onsubmit = event => {
    event.preventDefault();
    const key = $('basketProduct').value;
    const point = groups.get(key)?.at(-1);
    const quantity = $('basketQuantity').valueAsNumber;
    if (!point || !Number.isFinite(quantity) || quantity <= 0) {
        $('basketNotice').textContent = 'Escolha um produto e informe uma quantidade maior que zero.';
        return;
    }
    const next = products.filter(p => p.key !== key);
    save([...next, { key, name: point.name, unit: point.unit, quantity }]);
};
for (const id of ['basketBase','basketEnd']) $(id).onchange = render;
document.addEventListener('market-updated', render);

export function updateBasket(receipts) {
    groups = compareProducts(receipts);
    const select = $('basketProduct');
    const previous = select.value;
    select.replaceChildren();
    for (const [key, points] of groups) {
        const p = points.at(-1);
        select.add(new Option(p.name + ' / ' + p.unit, key));
    }
    if (groups.has(previous)) select.value = previous;
    const months = [...new Set(receipts.map(r => r.date.slice(0, 7)))].sort();
    if (!$('basketBase').value && months.length) $('basketBase').value = months[0];
    if (!$('basketEnd').value && months.length > 1) $('basketEnd').value = months.at(-1);
    render();
}

function showWorkHours(before, after, covered, count) {
    const first = $('workOld');
    const last = $('workNew');
    const result = $('workResult');
    if (!first.validity.valid || !last.validity.valid) {
        result.textContent = 'Informe um valor positivo para a hora líquida.';
        return;
    }
    const oldMinutes = Math.round(before / first.valueAsNumber * 60);
    const newMinutes = Math.round(after / (last.value === '' ? first.valueAsNumber : last.valueAsNumber) * 60);
    const duration = minutes => Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min';
    const delta = newMinutes - oldMinutes;
    const change = delta === 0 ? 'O tempo de trabalho é igual.' :
        'Você precisa de ' + duration(Math.abs(delta)) + (delta > 0 ? ' a mais.' : ' a menos.');
    result.textContent = 'Para os ' + covered + ' de ' + count + ' produtos com preços nos dois meses, o custo em trabalho passou de ' +
        duration(oldMinutes) + ' para ' + duration(newMinutes) + '. ' + change;
}

$('workOld').addEventListener('input', render);
$('workNew').addEventListener('input', render);
