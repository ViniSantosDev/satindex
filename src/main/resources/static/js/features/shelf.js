import { $, money } from '../shared/ui.js';
import { compareProducts, units } from '../domain/product-comparison.js';

let groups = new Map();
const reference = $('shelfReference');
for (const id of ['refUnit', 'offerUnit']) {
    for (const unit of Object.keys(units)) $(id).add(new Option(unit, unit));
    $(id).value = 'g';
}

function render() {
    const point = groups.get(reference.value)?.at(-1);
    $('manualShelf').hidden = Boolean(point);
    const out = $('offerResult');
    const [unit, factor] = units[$('offerUnit').value];
    const [referenceUnit, referenceFactor] = units[$('refUnit').value];
    if ((point?.unit ?? referenceUnit) !== unit) {
        out.textContent = 'Escolha unidades comparáveis nas duas embalagens.';
        return;
    }
    const fields = point ? ['offerPrice', 'offerSize'] : ['offerPrice', 'offerSize', 'refPrice', 'refSize'];
    if (!fields.every(id => $(id).validity.valid)) {
        out.textContent = 'Preencha os preços e conteúdos das embalagens.';
        return;
    }
    const previous = point?.price ?? $('refPrice').valueAsNumber / ($('refSize').valueAsNumber * referenceFactor);
    const size = $('offerSize').valueAsNumber * factor;
    const offer = $('offerPrice').valueAsNumber / size;
    const threshold = previous * size;
    const rate = (offer / previous - 1) * 100;
    const change = Math.abs(rate) < 0.005 ? 'Mesmo preço por ' + unit :
        Math.abs(rate).toLocaleString('pt-BR', {maximumFractionDigits: 2}) + '% ' + (rate > 0 ? 'mais caro' : 'mais barato') + ' por ' + unit;
    const source = point ? 'Última nota de ' + point.date.split('-').reverse().join('/') : 'Referência';
    out.textContent = source + ' a ' + money(previous) + '/' + unit + '. Oferta a ' + money(offer) + '/' + unit +
        '. ' + change + '. Para pagar no máximo o mesmo por ' + unit + ', a etiqueta pode chegar a ' +
        money(Math.floor(threshold * 100 + 1e-8) / 100) + '.';
}

export function updateShelf(receipts) {
    groups = compareProducts(receipts);
    const previous = reference.value;
    reference.replaceChildren(new Option('Outra embalagem da prateleira', ''));
    for (const [key, points] of groups) {
        const point = points.at(-1);
        if (point.unit !== 'embalagem') reference.add(new Option(point.name + ' / ' + point.unit, key));
    }
    if (groups.has(previous)) reference.value = previous;
    render();
}

reference.addEventListener('change', () => {
    const point = groups.get(reference.value)?.at(-1);
    if (point && units[$('offerUnit').value][0] !== point.unit) $('offerUnit').value = point.unit;
    render();
});
$('modo-mercado').addEventListener('input', render);
