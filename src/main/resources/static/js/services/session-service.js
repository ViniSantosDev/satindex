export let session = null;
let generation = 0;

export async function refreshSession() {
    const request = ++generation;
    const response = await fetch('/api/session', { cache: 'no-store' });
    if (!response.ok) throw new Error('Sessão indisponível');
    const next = await response.json();
    if (request === generation) {
        session = next;
        document.dispatchEvent(new CustomEvent('session-changed', { detail: next }));
    }
    return session ?? next;
}
