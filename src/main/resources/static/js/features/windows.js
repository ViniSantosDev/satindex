import { $, money } from '../shared/ui.js';
import { market } from '../services/market-service.js';
import { analyzeWindows } from '../domain/windows.js';

function render() {
    const out = $('windowResult');
    const details = $('windowExtremes');
    details.replaceChildren();
    if (!market?.history?.length) {
        out.textContent = 'A comparação precisa da série histórica de BTC em reais. Tente novamente quando os dados estiverem disponíveis.';
        return;
    }
    const amount = $('savingsAmount');
    const price = $('savingsPrice');
    const product = $('savingsProduct').value.trim();
    if (!amount.validity.valid || !price.validity.valid || !product) {
        out.textContent = 'Preencha o valor guardado, o produto e o preço de hoje.';
        return;
    }
    const result = analyzeWindows(market.history, Number($('windowDays').value), amount.valueAsNumber, price.valueAsNumber);
    const count = result.more + result.fewer + result.equal;
    if (!count) {
        out.textContent = 'Nenhuma janela com cotação nas duas datas para esse prazo.';
        return;
    }
    out.textContent = 'Em ' + count + (count === 1 ? ' janela' : ' janelas') + ', guardar bitcoin comprou mais unidades de ' + product + ' em ' +
        result.more + ', menos em ' + result.fewer + ' e a mesma quantidade em ' + result.equal + '.';
    for (const [title, period] of [['Melhor período', result.best], ['Pior período', result.worst]]) {
        const panel = document.createElement('details');
        const heading = document.createElement('summary');
        const info = document.createElement('p');
        heading.textContent = title + ' · ' + [period.start, period.end].map(d => d.split('-').reverse().join('/')).join(' a ');
        info.textContent = 'BTC de ' + money(period.initial) + ' para ' + money(period.final) +
            '. Com reais: ' + money(amount.valueAsNumber) + ' (' + period.cashUnits + ' un.). Com bitcoin: ' +
            money(period.bitcoin) + ' (' + period.bitcoinUnits + ' un.).';
        panel.append(heading, info);
        details.append(panel);
    }
}

$('windowDays').addEventListener('change', render);
$('savingsForm').addEventListener('input', render);
document.addEventListener('market-updated', render);
render();
