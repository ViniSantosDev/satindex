async function checked(response) {
    if (response.ok) return response.json();
    const error = new Error(response.status === 409
        ? 'A nota mudou em outro dispositivo. Copie suas alterações, cancele a edição e atualize as notas da conta.'
        : response.status === 401 || response.status === 403
            ? 'Sua sessão expirou. Os itens continuam no formulário. Copie-os antes de entrar novamente.'
            : 'Falha ao salvar ou consultar a conta. Tente novamente.');
    error.status = response.status;
    throw error;
}

export async function listAccountReceipts() {
    const receipts = [];
    let cursor = null;
    do {
        const query = cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
        const page = await checked(await fetch('/api/sync/receipts' + query, {
            cache: 'no-store', signal: AbortSignal.timeout(20000)
        }));
        receipts.push(...page.receipts);
        cursor = page.nextCursor;
    } while (cursor);
    return receipts;
}

export async function saveAccountReceipt(receipt, csrfToken) {
    const items = receipt.items.map(({ name, qty, total, product, unit, packSize }) =>
        ({ name, qty, total, product, unit, packSize }));
    return checked(await fetch('/api/sync/receipts/' + encodeURIComponent(receipt.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        body: JSON.stringify({ date: receipt.date, btcPrice: receipt.btcPrice,
            items, version: receipt.version ?? 0 }),
        signal: AbortSignal.timeout(20000)
    }));
}
