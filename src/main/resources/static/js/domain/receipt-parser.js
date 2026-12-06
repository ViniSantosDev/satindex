'use strict';

function decimal(s){return Number(String(s).replace(/\./g,'').replace(',','.'))}
function parseReceipt(text){
 const items=[]; let date='';
 const d=text.match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/);if(d)date=`${d[3]}-${d[2]}-${d[1]}`;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim(); if(!line||/^(?:total|subtotal|valor|troco|desconto|cpf|cnpj|chave|pagamento|dinheiro|cart[aã]o|pix|tribut|consulta|qtd|quantidade|item|c[oó]digo|data|emiss[aã]o)\b/i.test(line))continue;
  const m=line.match(/^(.*?)\s+(?:R\$\s*)?(\d[\d.]*,\d{2})\s*$/);if(!m)continue;
  let name=m[1].replace(/^\d{1,3}\s+\d{5,14}\s+/,'').replace(/^\d{5,14}\s+/,'').trim(),qty=1;
  const q=name.match(/\s+(\d+(?:,\d+)?)\s*(?:UN|UND|KG|PC|LT|L)\b(?:\s*[xX]?\s*(?:R\$\s*)?\d[\d.]*,\d{2})?\s*$/i);
  if(q){qty=decimal(q[1]);name=name.slice(0,q.index).trim();if(/\bKG\b/i.test(q[0]))name+=' / kg';else if(/\b(?:LT|L)\b/i.test(q[0]))name+=' / L';}
  if(!/[a-zÀ-ÿ]/i.test(name)||!Number.isFinite(qty)||qty<=0)continue;
  const total=decimal(m[2]);if(total>0&&Number.isFinite(total))items.push({name:name.slice(0,80),qty,total});
 }
 return {date,items:items.slice(0,200)};
}
export { parseReceipt as parseReceiptText };
