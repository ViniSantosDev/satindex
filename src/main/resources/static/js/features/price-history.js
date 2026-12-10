'use strict';
import { $, money, num, pct, today, sats, fmt, change, cell, button } from '../shared/ui.js';
import { convert } from './converter.js';
import { market, refreshMarket } from '../services/market-service.js';
const key='satindex-v1';
let rows=[]; const valid=r=>r&&typeof r.name==='string'&&r.name.trim().length>0&&r.name.length<=80&&Number.isFinite(r.price)&&r.price>0&&r.price<=1e8&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&r.date<=today()&&['income','expense'].includes(r.kind);
try{const x=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(x))rows=x.filter(valid).slice(0,5000)}catch{ $('notice').textContent='Não foi possível ler os dados locais.' }
$('date').value=today();$('date').max=today();
const id=r=>JSON.stringify([r.name.toLocaleLowerCase('pt-BR'),r.kind]), groups=()=>{const m=new Map();for(const r of rows){const k=id(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}for(const v of m.values())v.sort((a,b)=>a.date.localeCompare(b.date));return m};
function save(next){try{localStorage.setItem(key,JSON.stringify(next));rows=next;return true}catch{$('notice').textContent='Falha ao salvar. Verifique o armazenamento do navegador.';return false}}
function historical(r){const p=market?.history.find(p=>p.date===r.date);return sats(r.price,p?.brl)}
function render(){const g=groups(), selected=$('selected'), old=selected.value;selected.replaceChildren();$('items').replaceChildren();for(const [k,list] of g){const a=list[0],b=list.at(-1),tr=document.createElement('tr');cell(tr,`${b.name} · ${b.kind==='income'?'Renda':'Despesa'}`);cell(tr,money(b.price));cell(tr,fmt(sats(b.price,market?.price)));cell(tr,list.length>1?pct(change(a.price,b.price)):'—');cell(tr,list.length>1?pct(change(historical(a),historical(b))):'—');button(cell(tr,''),'Ver histórico',()=>{selected.value=k;detail()});$('items').append(tr);const o=document.createElement('option');o.value=k;o.textContent=b.name+' · '+(b.kind==='income'?'Renda':'Despesa');selected.append(o)}if(g.has(old))selected.value=old;detail()}
function detail(){const list=groups().get($('selected').value)||[];$('observations').replaceChildren();for(const r of list){const tr=document.createElement('tr');cell(tr,r.date);cell(tr,money(r.price));cell(tr,fmt(historical(r)));button(cell(tr,''),'Remover',()=>{if(save(rows.filter(x=>x!==r)))render()});$('observations').append(tr)}draw(list)}
let chartDays = [];
let chartItem;
const dayControl = $('historyDay');

function selectDay(index) {
    const day = chartDays[index];
    if (!day) return;
    dayControl.value = index;
    const date = day.date.split('-').reverse().join('/');
    const observed = day.observations.map(row => money(row.price) + ' (' + fmt(historical(row)) + ')');
    const reading = date + ' · Simulação: ' + fmt(day.value) +
        (observed.length ? ' · Observado: ' + observed.join(', ') : ' · Sem registro nesta data');
    $('historyReading').textContent = reading;
    dayControl.setAttribute('aria-valuetext', reading);
    $('historyMarker').style.left = day.position * 100 + '%';
}

function inspectHistory(points, list, x) {
    const item = $('selected').value;
    const previousDate = item === chartItem ? chartDays[Number(dayControl.value)]?.date : null;
    chartItem = item;
    const observations = new Map();
    for (const row of list) {
        if (!observations.has(row.date)) observations.set(row.date, []);
        observations.get(row.date).push(row);
    }
    chartDays = points.map(point => ({
        ...point,
        position: x(point.date) / $('chart').width,
        observations: observations.get(point.date) ?? []
    }));
    $('historyInspector').hidden = $('historyMarker').hidden = !chartDays.length;
    if (!chartDays.length) return;
    dayControl.max = chartDays.length - 1;
    const index = chartDays.findIndex(day => day.date === previousDate);
    selectDay(index < 0 ? chartDays.length - 1 : index);
}

function inspectPointer(event) {
    if (!chartDays.length) return;
    const bounds = $('chart').getBoundingClientRect();
    const position = (event.clientX - bounds.left) / bounds.width;
    let nearest = 0;
    for (let i = 1; i < chartDays.length; i++) {
        if (Math.abs(chartDays[i].position - position) < Math.abs(chartDays[nearest].position - position)) nearest = i;
    }
    if (nearest !== Number(dayControl.value)) selectDay(nearest);
}

$('chart').addEventListener('pointermove', inspectPointer);
$('chart').addEventListener('click', inspectPointer);
dayControl.addEventListener('input', () => selectDay(Number(dayControl.value)));

function draw(list){const c=$('chart'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.font='14px system-ui';ctx.fillStyle='#a8b6c8';if(!market?.history.length||!list.length){inspectHistory([], [], null);ctx.fillText('Selecione um item e aguarde os dados de mercado.',25,40);return}const hist=market.history.slice().sort((a,b)=>a.date.localeCompare(b.date)), points=hist.map(p=>({date:p.date,value:sats(list.at(-1).price,p.brl)})), actual=list.map(r=>({date:r.date,value:historical(r)})).filter(p=>p.value!==null), max=Math.max(...points.concat(actual).map(p=>p.value))*1.1||1, start=Date.parse(hist[0].date), end=Date.parse(hist.at(-1).date), x=d=>110+(Date.parse(d)-start)/Math.max(1,end-start)*(w-135), y=v=>h-35-v/max*(h-55);for(let i=0;i<=4;i++){const v=max*i/4;ctx.strokeStyle='#2c3746';ctx.beginPath();ctx.moveTo(110,y(v));ctx.lineTo(w-25,y(v));ctx.stroke();ctx.fillText(num(v),10,y(v)+4)}ctx.strokeStyle='#f4a340';ctx.lineWidth=2;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(x(p.date),y(p.value)):ctx.moveTo(x(p.date),y(p.value)));ctx.stroke();ctx.fillStyle='#65b7ff';for(const p of actual){ctx.beginPath();ctx.arc(x(p.date),y(p.value),5,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#a8b6c8';ctx.fillText(hist[0].date,110,h-10);ctx.fillText(hist.at(-1).date,w-110,h-10);inspectHistory(points,list,x)}
$('selected').addEventListener('change',detail);$('itemForm').addEventListener('submit',e=>{e.preventDefault();const r={name:$('name').value.trim(),price:Number($('price').value),date:$('date').value,kind:$('kind').value};if(!valid(r)||rows.length>=5000){$('notice').textContent='Dados inválidos ou limite de 5.000 observações.';return}const next=rows.filter(x=>!(id(x)===id(r)&&x.date===r.date));next.push(r);if(save(next)){$('notice').textContent='Observação salva. Registros do mesmo item e data são substituídos.';render();$('selected').value=id(r);detail()}});
$('export').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='satindex-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});$('import').addEventListener('change',async e=>{try{const file=e.target.files[0];if(!file||file.size>2e6)throw Error();const data=JSON.parse(await file.text());if(!Array.isArray(data)||data.length>5000||!data.every(valid))throw Error();if(confirm('Substituir todos os registros locais pelo backup?')&&save(data.map(({name,price,date,kind})=>({name,price,date,kind}))))render()}catch{$('notice').textContent='Backup inválido.'}finally{e.target.value=''}});
async function refresh(){try{await refreshMarket();$('quote').textContent=money(market.price);$('hundred').textContent=fmt(sats(100,market.price));const ip=market.ipca.slice(-12);$('ipca').textContent=ip.length===12?pct((ip.reduce((a,p)=>a*(1+p.percent/100),1)-1)*100):'—';$('ipcaDate').textContent=ip.length?'Último mês: '+ip.at(-1).date.slice(0,7):'Sem dados';$('status').textContent=(market.stale?'Cache desatualizado · ':'Cotação · ')+new Date(market.updatedAt).toLocaleString('pt-BR');convert('brl');render()}catch{$('status').textContent='API indisponível; dados locais preservados.'}}render();refresh();setInterval(refresh,900000);
