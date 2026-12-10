export let market = null;
export async function refreshMarket() {
  const response = await fetch('/api/market', { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Market HTTP ${response.status}`);
  market = await response.json();
  document.dispatchEvent(new Event('market-updated'));
  return market;
}
