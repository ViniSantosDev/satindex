const $=id=>document.getElementById(id), money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}), num=n=>Math.round(n).toLocaleString('pt-BR'), pct=n=>n==null?'—':`${n.toFixed(2).replace('.',',')}%`, today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
function sats(p,q){return q>0?p*1e8/q:null}function fmt(n){return n==null?'—':num(n)+' sats'}function change(a,b){return a!=null&&a>0&&b!=null?(b/a-1)*100:null}
function cell(tr,v){const td=document.createElement('td');td.textContent=v;tr.append(td);return td}function button(td,label,fn){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);td.append(b)}

export { $, money, num, pct, today, sats, fmt, change, cell, button };
