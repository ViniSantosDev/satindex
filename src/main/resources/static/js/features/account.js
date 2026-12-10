import { $ } from '../shared/ui.js';

function notice(message) {
    $('accountStatus').textContent = message;
    $('accountStatus').hidden = !message;
}

async function refreshAccount() {
    const response = await fetch('/api/session', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const session = await response.json();
    $('account').hidden = !session.loginEnabled;
    $('signIn').hidden = session.authenticated;
    $('signOut').hidden = !session.authenticated;
    $('signOut').onclick = async () => {
        $('signOut').disabled = true;
        try {
            const result = await fetch('/api/logout', {
                method: 'POST', headers: { 'X-CSRF-TOKEN': session.csrfToken }
            });
            await refreshAccount();
            if (!result.ok && $('signIn').hidden) throw new Error();
            notice('Sessão encerrada.');
        } catch {
            notice('Falha ao confirmar a saída. Atualize a página para verificar a sessão.');
        } finally {
            $('signOut').disabled = false;
        }
    };
}

function refresh() {
    refreshAccount().catch(() => {
        $('account').hidden = true;
        notice('Conta indisponível. Suas notas locais continuam acessíveis.');
    });
}
window.addEventListener('pageshow', refresh);
refresh();
if (new URLSearchParams(location.search).get('login') === 'failed') {
    notice('A entrada com Google não foi concluída.');
}
