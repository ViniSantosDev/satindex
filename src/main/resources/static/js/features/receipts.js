
import {
    $, money, today, sats, fmt,
    change, pct, cell, button
} from '../shared/ui.js';

import { market } from '../services/market-service.js';
import { parseReceiptText } from '../domain/receipt-parser.js';
import { recognizeReceipt } from '../services/ocr-service.js';
import { bindCapture } from './receipt-capture.js';

(() => {
    const store = 'satindex-receipts-v1';

    let receipts = [];
    let draft = [];
    let busy = false;

    const quotes = new Map();
    const pending = new Map();

    const status = message => {
        $('receiptStatus').textContent = message;
    };

    // ========================================
    // VALIDACOES
    // ========================================

    const dateOk = date =>
        typeof date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isFinite(Date.parse(date)) &&
        new Date(date + 'T00:00:00Z')
            .toISOString().slice(0, 10) === date &&
        date <= today();

    const good = item =>
        item &&
        typeof item.name === 'string' &&
        item.name.trim().length > 0 &&
        item.name.length <= 80 &&
        Number.isFinite(item.qty) &&
        item.qty > 0 &&
        item.qty <= 1e6 &&
        Number.isFinite(item.total) &&
        item.total > 0 &&
        item.total <= 1e8;

    const goodReceipt = receipt =>
        receipt &&
        typeof receipt.id === 'string' &&
        dateOk(receipt.date) &&
        Array.isArray(receipt.items) &&
        receipt.items.length > 0 &&
        receipt.items.length <= 200 &&
        receipt.items.every(good) &&
        (
            receipt.btcPrice === null ||
            (
                Number.isFinite(receipt.btcPrice) &&
                receipt.btcPrice > 0
            )
        );

    // ========================================
    // COTACAO HISTORICA
    // ========================================

    function quote(date) {
        const cached = quotes.get(date);

        if (cached) {
            return cached;
        }

        const historical = market?.history?.find(
            item => item.date === date
        );

        return historical && Number(historical.brl) > 0
            ? Number(historical.brl)
            : null;
    }

    async function loadQuote(date) {
        if (!dateOk(date)) {
            return null;
        }

        if (quotes.has(date)) {
            return quotes.get(date);
        }

        if (pending.has(date)) {
            return pending.get(date);
        }

        const request = (async () => {
            try {
                const params = new URLSearchParams({ date });

                const response = await fetch(
                    `/api/market/btc/history?${params}`,
                    {
                        signal: AbortSignal.timeout(15000)
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        `HTTP ${response.status}`
                    );
                }

                const data = await response.json();

                if (
                    data.date !== date ||
                    data.currency !== 'BRL' ||
                    !Number.isFinite(data.btcPrice) ||
                    data.btcPrice <= 0
                ) {
                    throw new Error('Cotação inválida');
                }

                quotes.set(date, data.btcPrice);

                return data.btcPrice;

            } catch (error) {
                console.warn(
                    '[Receipt] Cotação histórica:',
                    date,
                    error
                );

                // Fallback somente para a mesma data.
                return quote(date);
            }
        })();

        pending.set(date, request);

        try {
            return await request;
        } finally {
            pending.delete(date);
        }
    }

    // ========================================
    // CALCULOS MONETARIOS
    // ========================================

    function calculateSats(value, btcPrice) {
        if (
            !Number.isFinite(btcPrice) ||
            btcPrice <= 0
        ) {
            return null;
        }

        return Math.round(
            value / btcPrice * 100_000_000
        );
    }

    function formatSats(value) {
        return value === null
            ? '—'
            : `${value.toLocaleString('pt-BR')} sats`;
    }

    function enrich(receipt) {
        const totalBrl = Math.round(
            receipt.items.reduce(
                (sum, item) => sum + item.total, 0
            ) * 100
        ) / 100;

        const btcPrice = receipt.btcPrice;

        const items = receipt.items.map(item => {
            const unitPriceBrl = item.total / item.qty;

            return {
                ...item,
                unitPriceBrl,
                unitPriceSats: calculateSats(
                    unitPriceBrl,
                    btcPrice
                ),
                totalSats: calculateSats(
                    item.total,
                    btcPrice
                )
            };
        });

        return {
            ...receipt,
            totalBrl,
            totalSats: calculateSats(
                totalBrl,
                btcPrice
            ),
            items
        };
    }

    // ========================================
    // PERSISTENCIA
    // ========================================

  function loadReceipts() {
      try {
          const data = JSON.parse(
              localStorage.getItem(store) || '[]'
          );

          if (!Array.isArray(data)) {
              return;
          }

          receipts = data.filter(goodReceipt).map(enrich);

          localStorage.setItem(
              store,
              JSON.stringify(receipts)
          );

          console.log(
              '[Receipt] Histórico atualizado:',
              receipts
          );

      } catch (error) {
          console.error('[Receipt]', error);
          status('Não foi possível ler notas locais.');
      }
  }

    function persist(next) {
        try {
            const enriched = next.map(enrich);

            localStorage.setItem(
                store,
                JSON.stringify(enriched)
            );

            receipts = enriched;

            return true;

        } catch (error) {
            console.error(
                '[Receipt] Falha na persistência:',
                error
            );

            status('Armazenamento indisponível.');

            return false;
        }
    }

    function signature(date, items) {
        return JSON.stringify([
            date,
            items.map(item => [
                item.name.trim(),
                item.qty,
                item.total
            ])
        ]);
    }

    // ========================================
    // PREVIA DOS PRODUTOS
    // ========================================

    function totals() {
        const btcPrice = quote(
            $('receiptDate').value
        );

        for (const tr of $('receiptRows').rows) {
            const item = draft[
                Number(tr.dataset.index)
            ];

            tr.cells[3].textContent = good(item)
                ? money(item.total / item.qty)
                : '—';

            tr.cells[4].textContent = good(item)
                ? formatSats(
                    calculateSats(
                        item.total / item.qty,
                        btcPrice
                    )
                )
                : '—';
        }

        const total = draft.reduce(
            (sum, item) =>
                sum + (
                    Number.isFinite(item.total)
                        ? item.total
                        : 0
                ),
            0
        );

        $('receiptTotal').textContent =
            'Total dos itens: ' + money(total) +
            (
                btcPrice
                    ? ' · ' + formatSats(
                        calculateSats(total, btcPrice)
                    ) + ' · BTC diário: ' + money(btcPrice)
                    : ' · Cotação histórica indisponível'
            );
    }

    async function refreshQuote() {
        const date = $('receiptDate').value;

        totals();

        await loadQuote(date);

        if ($('receiptDate').value === date) {
            totals();
        }
    }

    function renderDraft() {
        const host = $('receiptRows');

        host.replaceChildren();

        draft.forEach((item, index) => {
            const tr = document.createElement('tr');

            tr.dataset.index = index;

            for (const field of ['name', 'qty', 'total']) {
                const td = cell(tr, '');
                const input = document.createElement('input');

                input.setAttribute(
                    'aria-label',
                    field === 'name'
                        ? 'Produto'
                        : field === 'qty'
                            ? 'Quantidade'
                            : 'Total líquido'
                );

                input.type = field === 'name'
                    ? 'text'
                    : 'number';

                input.value = item[field];

                if (field === 'name') {
                    input.maxLength = 80;
                } else {
                    input.min = '0.001';
                    input.step = 'any';
                }

                input.addEventListener('input', () => {
                    item[field] = field === 'name'
                        ? input.value
                        : Number(input.value);

                    totals();
                });

                td.append(input);
            }

            cell(tr, '');
            cell(tr, '');

            button(cell(tr, ''), 'Remover', () => {
                if (busy) return;

                draft.splice(index, 1);
                renderDraft();
            });

            host.append(tr);
        });

        totals();
    }

    // ========================================
    // COMPARACAO HISTORICA
    // ========================================

    function compare() {
        const groups = new Map();

        for (const receipt of receipts) {
            for (const item of receipt.items) {
                const key = item.name
                    .toLocaleLowerCase('pt-BR')
                    .replace(/\s+/g, ' ')
                    .trim();

                if (!groups.has(key)) {
                    groups.set(key, []);
                }

                groups.get(key).push({
                    name: item.name,
                    date: receipt.date,
                    price: item.total / item.qty,
                    btcPrice: receipt.btcPrice
                });
            }
        }

        const host = $('receiptCompare');

        host.replaceChildren();

        for (const list of groups.values()) {
            list.sort(
                (a, b) => a.date.localeCompare(b.date)
            );

            const first = list[0];
            const last = list.at(-1);

            const tr = document.createElement('tr');

            const firstSats = calculateSats(
                first.price,
                first.btcPrice
            );

            const lastSats = calculateSats(
                last.price,
                last.btcPrice
            );

            cell(tr, last.name);
            cell(tr, money(first.price));
            cell(tr, money(last.price));

            cell(
                tr,
                list.length > 1
                    ? pct(change(first.price, last.price))
                    : '—'
            );

            cell(
                tr,
                list.length > 1 &&
                firstSats !== null &&
                firstSats > 0 &&
                lastSats !== null
                    ? pct(change(firstSats, lastSats))
                    : '—'
            );

            cell(tr, String(list.length));

            host.append(tr);
        }
    }

    // ========================================
    // HISTORICO DE NOTAS
    // ========================================

    function renderHistory() {
        const host = $('receiptHistory');

        host.replaceChildren();

        for (const raw of [...receipts].reverse()) {
            const receipt = enrich(raw);

            const details = document.createElement('details');
            const summary = document.createElement('summary');

            const formattedDate = receipt.date
                .split('-')
                .reverse()
                .join('/');

            summary.textContent =
                formattedDate +
                ' · ' + receipt.items.length + ' itens' +
                ' · ' + money(receipt.totalBrl) +
                ' · ' + formatSats(receipt.totalSats);

            details.open = true;
            details.append(summary);

            const quotation = document.createElement('p');

            quotation.textContent = receipt.btcPrice
                ? 'Cotação BTC: ' + money(receipt.btcPrice)
                : 'Cotação histórica indisponível';

            details.append(quotation);

            for (const item of receipt.items) {
                const p = document.createElement('p');

                p.textContent =
                    item.name +
                    ' · ' + item.qty +
                    ' × ' + money(item.unitPriceBrl) +
                    ' · ' + formatSats(item.unitPriceSats) +
                    ' / unidade' +
                    ' · Total: ' + formatSats(item.totalSats);

                details.append(p);
            }

            host.append(details);
        }

        // A comparação não deve impedir a exibição das notas.
        try {
            compare();
        } catch (error) {
            console.error(
                '[Receipt] Falha na comparação:',
                error
            );
        }
    }

    // ========================================
    // OCR E INTERPRETACAO
    // ========================================

    function parse() {
        const result = parseReceiptText(
            $('receiptText').value
        );

        if (dateOk(result.date)) {
            $('receiptDate').value = result.date;
        }

        draft = result.items;

        renderDraft();

        void refreshQuote();

        status(
            draft.length +
            ' possíveis itens. Revise nomes, quantidades e preços.'
        );
    }

    function setBusy(value) {
        busy = value;

        $('parseReceipt').disabled = value;
        $('saveReceipt').disabled = value;
        $('addReceiptRow').disabled = value;
        $('receiptDate').disabled = value;

        $('receiptRows')
            .querySelectorAll('input, button')
            .forEach(element => {
                element.disabled = value;
            });
    }

    const capture = bindCapture({
        status,

        onScan: async image => {
            if (busy) return;

            setBusy(true);

            try {
                const text = await recognizeReceipt(
                    image,
                    status
                );

                $('receiptText').value = text.slice(
                    0, 50000
                );

                parse();

            } catch (error) {
                console.error('[OCR]', error);

                status(
                    'Falha no OCR: ' +
                    (error?.message || String(error))
                );

            } finally {
                setBusy(false);
            }
        }
    });

    // ========================================
    // SALVAMENTO DA NOTA
    // ========================================

    async function saveReceipt() {
        if (busy) return;

        const date = $('receiptDate').value;

        if (!dateOk(date)) {
            status('Data da compra inválida.');
            return;
        }

        if (!draft.length) {
            status('Nenhum produto identificado.');
            return;
        }

        if (!draft.every(good)) {
            status('Revise nomes, quantidades e preços.');
            return;
        }

        const items = draft.map(item => ({
            name: item.name.trim(),
            qty: item.qty,
            total: item.total
        }));

        const duplicate = receipts.some(receipt =>
            signature(receipt.date, receipt.items) ===
            signature(date, items)
        );

        if (duplicate) {
            renderHistory();

            status(
                'Nota já salva. Confira o histórico abaixo.'
            );

            $('receiptHistory').scrollIntoView({
                behavior: 'smooth'
            });

            return;
        }

        setBusy(true);

        let saved = false;

        try {
            status('Consultando cotação histórica...');

            const btcPrice = await loadQuote(date);

            const receipt = enrich({
                id: crypto.randomUUID(),
                date,
                items,
                btcPrice,
                createdAt: new Date().toISOString()
            });

            if (!persist([...receipts, receipt])) {
                return;
            }

            saved = true;

            console.log('[Receipt] Nota salva:', receipt);

            draft = [];

            $('receiptText').value = '';

            renderDraft();
            renderHistory();

            if (typeof capture?.clear === 'function') {
                try {
                    capture.clear();
                } catch (error) {
                    console.warn(error);
                }
            }

            status(
                btcPrice
                    ? 'Nota salva com valores em sats!'
                    : 'Nota salva em reais. Cotação histórica indisponível.'
            );

            $('receiptHistory').scrollIntoView({
                behavior: 'smooth'
            });

        } catch (error) {
            console.error('[Receipt]', error);

            status(
                saved
                    ? 'Nota salva, mas houve falha ao atualizar a tela.'
                    : 'Falha ao salvar: ' + error.message
            );

        } finally {
            setBusy(false);
        }
    }

    // ========================================
    // EXPORTACAO JSON
    // ========================================

    function exportReceipts() {
        const data = receipts.map(enrich);

        const json = JSON.stringify(data, null, 2);

        const blob = new Blob(
            [json],
            { type: 'application/json' }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');

        link.href = url;
        link.download = `satindex-notas-${today()}.json`;

        document.body.append(link);

        link.click();
        link.remove();

        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

        status('Histórico exportado em JSON.');
    }

    // ========================================
    // IMPORTACAO JSON
    // ========================================

    async function importReceipts(event) {
        if (busy) {
            event.target.value = '';
            return;
        }

        try {
            const file = event.target.files[0];

            if (!file || file.size > 5e6) {
                throw new Error('Arquivo inválido');
            }

            const data = JSON.parse(await file.text());

            if (
                !Array.isArray(data) ||
                !data.every(goodReceipt)
            ) {
                throw new Error('Backup inválido');
            }

            if (
                confirm('Substituir histórico de notas?') &&
                persist(data)
            ) {
                renderHistory();

                status('Notas restauradas.');
            }

        } catch (error) {
            console.error(error);

            status('Backup de notas inválido.');

        } finally {
            event.target.value = '';
        }
    }

    // ========================================
    // INICIALIZACAO
    // ========================================
    loadReceipts();

    $('receiptDate').value = today();
    $('receiptDate').max = today();

    $('receiptDate').addEventListener(
        'change',
        refreshQuote
    );

    $('addReceiptRow').onclick = () => {
        if (busy || draft.length >= 200) return;

        draft.push({
            name: '',
            qty: 1,
            total: 0
        });

        renderDraft();
    };

    $('parseReceipt').onclick = parse;
    $('saveReceipt').onclick = saveReceipt;
    $('exportReceipts').onclick = exportReceipts;
    $('importReceipts').onchange = importReceipts;

    renderDraft();
    renderHistory();

    status('Pronto para abrir a câmera ou enviar uma imagem.');

    void refreshQuote();

    setInterval(totals, 3000);

})();
