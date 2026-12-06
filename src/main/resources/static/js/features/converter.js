import { $, sats } from '../shared/ui.js';
import { market } from '../services/market-service.js';
export function convert(from){if(!market?.price)return;const v=Number($(from).value);if(!Number.isFinite(v)||v<0)return;if(from==='brl')$('sats').value=Math.round(sats(v,market.price));else $('brl').value=(v*market.price/1e8).toFixed(2)}$('brl').addEventListener('input',()=>convert('brl'));$('sats').addEventListener('input',()=>convert('sats'));

