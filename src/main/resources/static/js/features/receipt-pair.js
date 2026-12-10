import { $, money, cell } from '../shared/ui.js';
import { comparePair } from '../domain/receipt-pair.js';

const base = $('pairBase');
const other = $('pairOther');
let purchases = [];
const total = receipt => receipt.items.reduce((sum, item) => sum + item.total, 0);
const describe = item => item.name + ' (' + item.unit + ')';

function render() {
    const first = purchases[base.selectedIndex];
    const second = purchases[other.selectedIndex];
    const summary = $('pairSummary');
    $('pairRows').replaceChildren();
    $('pairBreakdown').hidden = true;
    $('pairExclusive').textContent = '';
    if (!first || !second || first === second) {
        summary.textContent = purchases.length < 2 ? 'Salve duas notas para comparar as compras.' : 'Escolha duas notas diferentes.';
        return;
    }
    const { shared, onlyBase, onlyOther, before, after } = comparePair(first, second);
    const difference = after - before;
    const totals = 'Total das notas: ' + money(total(first)) + ' e ' + money(total(second)) + '. ';
    if (shared.length) {
        const change = difference === 0 ? 'o mesmo valor' :
            money(Math.abs(difference) / 100) + (difference > 0 ? ' a mais' : ' a menos');
        summary.textContent = totals + 'Nas quantidades da primeira compra, os produtos em comum (' + shared.length +
            ') passaram de ' + money(before / 100) + ' para ' + money(after / 100) + '. Ou seja, você pagaria ' + change + '.';
        for (const item of shared) {
            const row = document.createElement('tr');
            cell(row, item.name);
            cell(row, item.quantity.toLocaleString('pt-BR', { maximumSignificantDigits: 6 }) + ' ' + item.unit);
            cell(row, money(item.oldCents / 100));
            cell(row, money(item.newCents / 100));
            cell(row, (item.delta > 0 ? '+' : '') + money(item.delta / 100));
            $('pairRows').append(row);
        }
        $('pairBreakdown').hidden = false;
    } else {
        summary.textContent = totals + 'As notas não têm produtos comparáveis em comum.';
    }
    $('pairExclusive').textContent = 'Só na referência: ' + (onlyBase.map(describe).join(', ') || 'nenhum') +
        '. Só na outra nota: ' + (onlyOther.map(describe).join(', ') || 'nenhum') + '.';
}

export function updatePair(receipts) {
    purchases = [...receipts].sort((a, b) => a.date.localeCompare(b.date));
    for (const select of [base, other]) {
        const previous = select.value;
        select.replaceChildren();
        purchases.forEach((receipt, index) => {
            const label = receipt.date.split('-').reverse().join('/') + ' · ' + money(total(receipt)) +
                ' · ' + receipt.items[0].name + ' · nota ' + (index + 1);
            select.add(new Option(label, receipt.id));
        });
        select.value = previous;
        if (select.selectedIndex < 0) select.selectedIndex = purchases.length - (select === base && purchases.length > 1 ? 2 : 1);
        select.disabled = purchases.length < 2;
    }
    render();
}

base.addEventListener('change', render);
other.addEventListener('change', render);
