import { $, money } from '../shared/ui.js';

const product = $('eduProduct');
const before = $('eduBefore');
const after = $('eduAfter');
const name = $('eduName');
const result = $('eduResult');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumSignificantDigits: 4 });

function compare() {
    if (!before.validity.valid || !after.validity.valid) {
        result.textContent = 'Informe dois preços positivos em reais, com até duas casas decimais.';
        return;
    }
    const item = product.value === 'custom' ? name.value.trim() || 'Seu produto' : product.value;
    const first = Math.round(before.valueAsNumber * 100);
    const difference = Math.round(after.valueAsNumber * 100) - first;
    if (difference === 0) {
        result.textContent = item + ' manteve o preço. Ou seja, o mesmo dinheiro ainda cobre a compra.';
        return;
    }
    const amount = money(Math.abs(difference) / 100);
    const rate = percent.format(Math.abs(difference) / first);
    result.textContent = difference > 0
        ? item + ' subiu ' + rate + '. Ou seja, você precisa de mais ' + amount + ' para a mesma compra.'
        : item + ' caiu ' + rate + '. Ou seja, com o dinheiro de antes, sobram ' + amount + '.';
}

product.addEventListener('change', () => {
    const option = product.selectedOptions[0];
    $('eduNameLabel').hidden = product.value !== 'custom';
    before.value = option.dataset.before ?? '';
    after.value = option.dataset.after ?? '';
    compare();
});
for (const input of [before, after, name]) input.addEventListener('input', compare);
compare();
