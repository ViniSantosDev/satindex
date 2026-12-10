// Independent feature initialization: market failures must not disable receipt capture.
import('./features/receipts.js').catch(error => {
  console.error('Falha ao inicializar notas:', error);
  document.getElementById('receiptStatus').textContent = 'Falha ao inicializar notas: ' + error.message;
});
import('./features/price-history.js').catch(error => {
  console.error('Falha ao inicializar mercado:', error);
  document.getElementById('status').textContent = 'Falha ao inicializar mercado: ' + error.message;
});

import('./features/account.js');

const mobileNav = document.getElementById('mobileNav');
mobileNav.addEventListener('click', event => {
  if (event.target.closest('a')) mobileNav.hidePopover();
});
