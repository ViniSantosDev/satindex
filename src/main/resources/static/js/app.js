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

const drawer = document.getElementById('sideNav');
document.getElementById('openNav').addEventListener('click', () => drawer.showModal());
document.getElementById('closeNav').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', event => {
  if (event.target.closest('nav a')) drawer.close();
  if (event.target !== drawer) return;
  const bounds = drawer.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) drawer.close();
});

import './features/education.js';
import './features/savings.js';
