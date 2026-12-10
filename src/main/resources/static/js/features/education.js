import { $, money } from '../shared/ui.js';

const product = $('eduProduct');
const before = $('eduBefore');
const after = $('eduAfter');
const name = $('eduName');
const result = $('eduResult');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumSignificantDigits: 4 });

const btcStart = $('eduBtcStart');
const btcEnd = $('eduBtcEnd');

function compareReserves() {
    const output = $('eduReserve');
    if (![before, after, btcStart, btcEnd].every(input => input.validity.valid)) {
        output.textContent = 'Preencha os quatro preços com valores positivos para comparar.';
        return;
    }
    const cash = before.valueAsNumber;
    const bitcoin = cash * (btcEnd.valueAsNumber / btcStart.valueAsNumber);
    const balance = value => {
        const cents = Math.round(value * 100) - Math.round(after.valueAsNumber * 100);
        if (cents === 0) return 'cobre exatamente a compra';
        return (cents > 0 ? 'sobram ' : 'faltam ') + money(Math.abs(cents) / 100);
    };
    let conclusion = 'Os dois saldos têm o mesmo poder de compra neste cenário.';
    if (btcEnd.valueAsNumber > btcStart.valueAsNumber) conclusion = 'Neste cenário, o bitcoin foi a melhor reserva de valor para essa compra.';
    if (btcEnd.valueAsNumber < btcStart.valueAsNumber) conclusion = 'Neste cenário, guardar reais preservou mais poder de compra.';
    output.textContent = conclusion + ' Com reais: ' + balance(cash) + '. Com bitcoin, o saldo final equivale a ' +
        money(bitcoin) + ': ' + balance(bitcoin) + '.';
}

function compare() {
    compareReserves();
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
for (const input of [before, after, name, btcStart, btcEnd]) input.addEventListener('input', compare);
compare();
