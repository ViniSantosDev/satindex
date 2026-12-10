import { session } from '../services/session-service.js';
import { listAccountReceipts, saveAccountReceipt } from '../services/receipt-sync.js';
import { updateBasket } from './fixed-basket.js';
import { compareProducts, validComparison } from '../domain/product-comparison.js';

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
    let edit = null;
    let accountKey = null;
    let cloudMode = false;
    let cloudReady = false;
    let sourceGeneration = 0;
    let newReceiptId = null;
    let historyPage = 1;
    const pageSize = 10;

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
        item.total <= 1e8 && validComparison(item);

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

      } catch {
          console.error('[Receipt] Falha ao ler notas locais.');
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
        const date = $('receiptDate').value;
        const btcPrice = edit?.receipt.date === date
            ? edit.receipt.btcPrice ?? quote(date)
            : quote(date);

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

            const fields = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = 'Produto e embalagem';
            fields.append(summary);
            const product = document.createElement('input');
            product.maxLength = 80;
            product.value = item.product || '';
            product.oninput = () => { item.product = product.value; };
            const unit = document.createElement('select');
            for (const value of ['', 'kg', 'g', 'L', 'mL', 'un']) {
                unit.add(new Option(value || 'Sem medida', value));
            }
            unit.value = item.unit || '';
            const size = document.createElement('input');
            size.type = 'number';
            size.className = 'pack-size';
            size.step = 'any';
            size.min = '0';
            size.value = item.packSize ?? '';
            size.disabled = !unit.value;
            unit.onchange = () => {
                item.unit = unit.value;
                size.disabled = !item.unit;
                size.value = item.unit ? size.value || '1' : '';
                item.packSize = item.unit ? Number(size.value) : null;
                totals();
            };
            size.oninput = () => { item.packSize = Number(size.value); totals(); };
            for (const [caption, control] of [
                ['Nome comum do produto', product],
                ['Unidade da embalagem', unit],
                ['Conteúdo por embalagem', size]
            ]) {
                const label = document.createElement('label');
                label.append(caption, control);
                fields.append(label);
            }
            cell(tr, '').append(fields);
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
        const from = $('compareFrom').value;
        const to = $('compareTo').value;
        const groups = compareProducts(receipts, from, to);
        const host = $('receiptCompare');
        host.replaceChildren();
        $('compareStatus').textContent = from && to && from > to
            ? 'Confira a ordem das datas.'
            : groups.size ? '' : 'Nenhuma compra neste período.';
        for (const list of groups.values()) {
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

            cell(tr, last.name + ' / ' + last.unit);
            for (const point of [first, last]) {
                const td = cell(tr, point.date.split('-').reverse().join('/'));
                const price = document.createElement('div');
                price.textContent = money(point.price) + ' · ' +
                    formatSats(calculateSats(point.price, point.btcPrice));
                const rate = document.createElement('small');
                rate.textContent = point.btcPrice ? 'BTC: ' + money(point.btcPrice) : 'Sem cotação na data';
                td.append(price, rate);
            }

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

    function updateMigrationControls() {
        const disabled = busy || Boolean(edit) || !cloudReady;
        $('migrateFile').disabled = disabled;
        $('migrateLocal').disabled = disabled;
    }

    function updateEditorMode() {
        updateMigrationControls();
        const editing = Boolean(edit);
        $('receiptEditorTitle').textContent = editing ? 'Editar nota' : 'Importar nota de supermercado';
        $('saveReceipt').textContent = editing ? 'Salvar alterações' : 'Confirmar e salvar histórico';
        $('cancelReceiptEdit').hidden = !editing;
        $('receiptCaptureControls').hidden = editing;
        $('receiptParseControls').hidden = editing;
        $('importReceipts').disabled = editing || cloudMode;
    }

    function startEdit(receipt) {
        if (busy || edit || (cloudMode && !cloudReady)) return;
        if (!$('cameraPanel').hidden) $('cancelCamera').click();
        edit = { receipt, previousDraft: draft, previousDate: $('receiptDate').value };
        draft = receipt.items.map(item => ({ ...item }));
        $('receiptDate').value = receipt.date;
        updateEditorMode();
        renderDraft();
        renderHistoryList();
        status('Revise a data e os itens da nota.');
        $('refreshReceipts').disabled = true;
        $('receiptDate').focus();
    }

    function finishEdit() {
        draft = edit.previousDraft;
        $('receiptDate').value = edit.previousDate;
        edit = null;
        $('refreshReceipts').disabled = !cloudMode;
        updateEditorMode();
    }

    function normalizeName(value) {
        return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
    }

    function renderHistoryList() {
        const host = $('receiptHistory');

        host.replaceChildren();

        const query = normalizeName($('receiptSearch').value);
        const from = $('receiptFrom').value;
        const to = $('receiptTo').value;
        const invalidPeriod = from && to && from > to;
        const matches = receipts.filter(receipt =>
            (!from || receipt.date >= from) &&
            (!to || receipt.date <= to) &&
            (!query || receipt.items.some(item => normalizeName(item.name).includes(query)))
        ).reverse().sort((a, b) => b.date.localeCompare(a.date));

        const pages = Math.max(1, Math.ceil(matches.length / pageSize));
        historyPage = Math.max(1, Math.min(historyPage, pages));
        $('historyPages').hidden = pages === 1;
        $('previousReceipts').disabled = historyPage === 1;
        $('nextReceipts').disabled = historyPage === pages;
        $('historyStatus').textContent = invalidPeriod
            ? 'A data inicial deve ser anterior ou igual à data final.'
            : matches.length
                ? `${matches.length} nota(s) · Página ${historyPage} de ${pages}`
                : 'Nenhuma nota encontrada.';
        const offset = (historyPage - 1) * pageSize;
        for (const receipt of matches.slice(offset, offset + pageSize)) {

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

            if (!edit) button(details, 'Editar nota', () => startEdit(receipt));
            host.append(details);
        }
    }

    function renderHistory() {
        renderHistoryList();
        // A comparação não deve impedir a exibição das notas.
        try {
            compare();
            updateBasket(receipts);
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
        $('receiptSource').disabled = value;
        $('refreshReceipts').disabled = value || Boolean(edit) || !cloudMode;
        $('signOut').disabled = value;
        updateMigrationControls();

        $('parseReceipt').disabled = value;
        $('saveReceipt').disabled = value;
        $('addReceiptRow').disabled = value;
        $('receiptDate').disabled = value;

        $('receiptRows')
            .querySelectorAll('input, button, select')
            .forEach(element => {
                element.disabled = value || (element.classList.contains('pack-size') &&
                    !element.closest('details').querySelector('select').value);
            });
    }

    const capture = bindCapture({
        status,

        onScan: async image => {
            if (busy) return;
            const context = sourceGeneration;
            setBusy(true);

            try {
                const text = await recognizeReceipt(
                    image,
                    status
                );

                if (context !== sourceGeneration) return;
                $('receiptText').value = text.slice(
                    0, 50000
                );

                parse();

            } catch (error) {
                if (context !== sourceGeneration) return;
                console.error('[OCR]', error);

                status(
                    'Falha no OCR: ' +
                    (error?.message || String(error))
                );

            } finally {
                if (context === sourceGeneration) setBusy(false);
            }
        }
    });

    // ========================================
    // SALVAMENTO DA NOTA
    // ========================================

    async function saveReceipt() {
        if (busy) return;
        if (cloudMode && !cloudReady) {
            status('Atualize as notas da conta antes de salvar.');
            return;
        }
        const context = sourceGeneration;
        const savingToAccount = cloudMode;

        const date = $('receiptDate').value;

        if (!dateOk(date)) {
            status('Data da compra inválida.');
            return;
        }

        if (!draft.length) {
            status('Nenhum produto identificado.');
            return;
        }

        if (draft.some(item => item.product?.trim() && !item.unit)) {
            status('Informe a unidade e o conteúdo da embalagem para vincular o nome comum.');
            return;
        }

        if (draft.length > 200 || !draft.every(good)) {
            status('Revise nomes, quantidades, preços e conteúdo das embalagens.');
            return;
        }

        const items = draft.map(item => ({
            name: item.name.trim(),
            qty: item.qty,
            total: item.total,
            ...(item.unit ? { unit: item.unit, packSize: item.packSize } : {}),
            ...(item.product?.trim() ? { product: item.product.trim() } : {})
        }));

        const original = edit?.receipt;
        newReceiptId ??= crypto.randomUUID();
        const duplicate = receipts.some(receipt =>
            receipt !== original &&
            signature(receipt.date, receipt.items) ===
            signature(date, items)
        );

        if (duplicate) {
            renderHistory();

            status(
                'Nota já salva. Confira o histórico abaixo.'
            );

            if (!original) $('receiptHistory').scrollIntoView({ behavior: 'smooth' });
            return;
        }

        setBusy(true);

        let saved = false;

        try {
            status('Consultando cotação histórica...');

            const btcPrice = original?.date === date && original.btcPrice != null
                ? original.btcPrice
                : await loadQuote(date);
            let receipt = {
                ...(original ?? { id: newReceiptId, createdAt: new Date().toISOString() }),
                date, items, btcPrice
            };
            if (context !== sourceGeneration) return;
            if (savingToAccount) {
                receipt = await saveAccountReceipt(receipt, session.csrfToken);
                if (context !== sourceGeneration) return;
            }
            const next = original
                ? receipts.map(existing => existing === original ? receipt : existing)
                : [...receipts, receipt];

            if (savingToAccount) {
                receipts = next.map(enrich);
            } else if (!persist(next)) {
                return;
            }
            newReceiptId = null;
            saved = true;

            if (original) {
                finishEdit();
            } else {
                draft = [];
                $('receiptText').value = '';
            }

            renderDraft();
            renderHistory();

            if (!original && typeof capture?.clear === 'function') {
                try {
                    capture.clear();
                } catch (error) {
                    console.warn(error);
                }
            }

            status(
                savingToAccount ? 'Nota salva na conta.' : btcPrice
                    ? 'Nota salva com valores em sats!'
                    : 'Nota salva em reais. Cotação histórica indisponível.'
            );

            $('receiptHistory').scrollIntoView({
                behavior: 'smooth'
            });

        } catch (error) {
            if (context !== sourceGeneration) return;
            if (error.status === 401 || error.status === 403) {
                $('signIn').hidden = false;
                $('signOut').hidden = true;
            }

            status(
                saved
                    ? 'Nota salva, mas houve falha ao atualizar a tela.'
                    : 'Falha ao salvar: ' + error.message
            );

        } finally {
            if (context === sourceGeneration) setBusy(false);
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

    const recoveryKey = store + '-before-restore';
    const backupNotice = message => { $('backupNotice').textContent = message; };

    function readBackup(raw) {
        const data = JSON.parse(raw);
        if (!Array.isArray(data) || !data.every(goodReceipt)) throw new Error('Backup inválido');
        return data;
    }

    function refreshRecoveryControl() {
        try {
            $('recoverReceipts').hidden = cloudMode || localStorage.getItem(recoveryKey) === null;
        } catch {
            backupNotice('Armazenamento local indisponível.');
        }
    }

    function replaceLocalHistory(data) {
        if (cloudMode) return;
        if (busy || edit) {
            backupNotice('Conclua a edição ou leitura em andamento antes de restaurar.');
            return;
        }
        let previous;
        let count;
        try {
            previous = localStorage.getItem(store) ?? '[]';
            count = readBackup(previous).length;
        } catch {
            backupNotice('Não foi possível ler o histórico atual para criar a cópia de recuperação.');
            return;
        }

        const dates = data.map(note => note.date).sort();
        const format = date => date.split('-').reverse().join('/');
        const period = dates.length ? format(dates[0]) + ' a ' + format(dates.at(-1)) : 'sem compras';
        if (!confirm('Restaurar ' + data.length + ' nota(s) (' + period + ')?' +
            '\nIsso substituirá ' + count + ' nota(s) neste navegador.')) return;

        try {
            if ((localStorage.getItem(store) ?? '[]') !== previous) {
                backupNotice('O histórico mudou em outra aba. Confira novamente antes de restaurar.');
                return;
            }
            localStorage.setItem(recoveryKey, previous);
        } catch {
            backupNotice('Não foi possível guardar a cópia de recuperação. O histórico foi preservado.');
            return;
        }

        $('recoverReceipts').hidden = false;
        if (!persist(data)) {
            backupNotice('Falha ao gravar as notas. O histórico anterior continua disponível.');
            return;
        }
        historyPage = 1;
        renderHistory();
        backupNotice('Histórico restaurado. A versão anterior está disponível para recuperação.');
    }

    async function importReceipts(event) {
        if (busy || cloudMode) {
            event.target.value = '';
            return;
        }

        const context = sourceGeneration;
        try {
            const file = event.target.files[0];

            if (!file || file.size > 5e6) {
                throw new Error('Arquivo inválido');
            }

            const raw = await file.text();
            if (context !== sourceGeneration) return;
            replaceLocalHistory(readBackup(raw));


        } catch {
            if (context !== sourceGeneration) return;
            console.error('[Receipt] Falha ao importar backup de notas.');

            backupNotice('Backup de notas inválido.');

        } finally {
            event.target.value = '';
        }
    }

    async function refreshAccountHistory() {
        if (busy || edit || !cloudMode) return;
        const context = ++sourceGeneration;
        cloudReady = false;
        setBusy(true);
        $('syncStatus').textContent = 'Buscando notas da conta…';
        try {
            const data = await listAccountReceipts();
            if (context !== sourceGeneration) return;
            if (!data.every(goodReceipt)) throw new Error('Dados da conta inválidos.');
            receipts = data.map(enrich);
            cloudReady = true;
            newReceiptId = null;
            renderHistory();
            $('syncStatus').textContent = 'Novas notas e alterações serão salvas na sua conta.';
        } catch {
            if (context === sourceGeneration) {
                $('syncStatus').textContent = 'Falha ao atualizar a conta. Tente novamente ou confira a sessão.';
            }
        } finally {
            if (context === sourceGeneration) setBusy(false);
        }
    }

    async function migrate(file) {
        if (!cloudMode || !cloudReady || busy || edit) return;
        const context = sourceGeneration;
        const notice = $('migrationStatus');
        const token = session.csrfToken;
        let confirmed = 0;
        setBusy(true);
        try {
            if (file && file.size > 5e6) throw new Error('Arquivo acima do limite de 5 MB.');
            const data = readBackup(file ? await file.text() : localStorage.getItem(store) ?? '[]');
            if (context !== sourceGeneration) return;
            const ids = new Set(data.map(note => note.id.toLowerCase()));
            if (ids.size !== data.length) throw new Error('O histórico contém identificadores repetidos.');
            if (!data.length) {
                notice.textContent = 'Nenhuma nota para copiar.';
                return;
            }
            if (!confirm('Copiar ' + data.length + ' nota(s) para a conta conectada? O histórico local será preservado.')) return;
            for (const note of data) {
                const id = await migrationId(note.id);
                if (context !== sourceGeneration) return;
                const saved = await saveAccountReceipt({ ...note, id, version: 0 }, token);
                if (context !== sourceGeneration) return;
                const index = receipts.findIndex(existing => existing.id === saved.id);
                if (index < 0) receipts.push(enrich(saved));
                else receipts[index] = enrich(saved);
                confirmed++;
            }
            notice.textContent = confirmed + ' nota(s) confirmada(s) na conta. Histórico local preservado.';
        } catch (error) {
            if (context !== sourceGeneration) return;
            const reason = error.status === 409 ? 'Uma nota com o mesmo identificador já tem conteúdo diferente na conta.' :
                'Verifique o arquivo, a conexão e a sessão antes de tentar novamente.';
            notice.textContent = confirmed + ' nota(s) confirmada(s) nesta tentativa. ' + reason + ' Histórico local preservado.';
        } finally {
            if (context === sourceGeneration) {
                setBusy(false);
                renderHistory();
            }
        }
    }

    async function migrationId(id) {
        if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return id.toLowerCase();
        // Older backups can contain non-UUID identifiers. Map them consistently across retries and devices.
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('satindex:legacy:' + id));
        const bytes = new Uint8Array(digest).slice(0, 16);
        bytes[6] = (bytes[6] & 15) | 128;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
    }

    $('migrateLocal').onclick = () => migrate(null);
    $('migrateFile').onchange = event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) void migrate(file);
    };

    function useSource(source) {
        ++sourceGeneration;
        cloudMode = source === 'account';
        $('migrationControls').hidden = !cloudMode;
        $('migrationStatus').textContent = '';
        backupNotice('');
        refreshRecoveryControl();
        cloudReady = false;
        newReceiptId = null;
        receipts = [];
        $('receiptSource').value = source;
        updateEditorMode();
        renderHistory();
        if (cloudMode) {
            void refreshAccountHistory();
        } else {
            loadReceipts();
            renderHistory();
            $('syncStatus').textContent = 'Notas salvas neste navegador.';
            $('refreshReceipts').disabled = true;
        }
    }

    function sessionChanged(current) {
        const nextKey = current?.authenticated && current.syncEnabled
            ? JSON.stringify(current.identity) : null;
        $('receiptSourceControls').hidden = !nextKey;
        if (nextKey === accountKey) return;
        accountKey = nextKey;
        if (edit) finishEdit();
        if (cloudMode) {
            draft = [];
            $('receiptText').value = '';
            capture.clear();
            renderDraft();
        }
        setBusy(false);
        // Invalida respostas de consultas iniciadas por outra sessão.
        useSource(nextKey ? 'account' : 'local');
    }

    $('receiptSource').onchange = () => {
        if (busy || edit) {
            $('receiptSource').value = cloudMode ? 'account' : 'local';
            status('Conclua ou cancele a edição antes de trocar de histórico.');
            return;
        }
        useSource($('receiptSource').value);
    };
    $('refreshReceipts').onclick = refreshAccountHistory;
    document.addEventListener('session-changed', event => sessionChanged(event.detail));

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
    $('cancelReceiptEdit').onclick = () => {
        if (busy || !edit) return;
        finishEdit();
        renderDraft();
        renderHistoryList();
        status('Edição cancelada.');
    };

    for (const id of ['receiptSearch', 'receiptFrom', 'receiptTo']) {
        $(id).addEventListener('input', () => {
            historyPage = 1;
            renderHistoryList();
        });
    }
    $('previousReceipts').onclick = () => { historyPage--; renderHistoryList(); };
    $('nextReceipts').onclick = () => { historyPage++; renderHistoryList(); };

    for (const id of ['compareFrom', 'compareTo']) {
        $(id).addEventListener('input', compare);
    }
    $('exportReceipts').onclick = exportReceipts;
    $('importReceipts').onchange = importReceipts;
    refreshRecoveryControl();
    $('recoverReceipts').onclick = () => {
        try {
            replaceLocalHistory(readBackup(localStorage.getItem(recoveryKey)));
        } catch {
            backupNotice('Cópia de recuperação indisponível ou inválida.');
        }
    };

    renderDraft();
    renderHistory();

    status('Pronto para abrir a câmera ou enviar uma imagem.');

    void refreshQuote();

    sessionChanged(session);
    setInterval(totals, 3000);

})();
