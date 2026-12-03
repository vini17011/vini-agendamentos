// ---------- Configuração ----------
const SERVICOS = [
  {id:'corte',  nome:'Corte',           info:'R$ 35'},
  {id:'barba',  nome:'Barba',           info:'R$ 25'},
  {id:'combo',  nome:'Corte + barba',   info:'R$ 55'}
];
const HORARIOS = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00']; // de 1 em 1 hora
const MESES_A_FRENTE = 6;          // até quantos meses à frente dá para agendar
const DIAS_SEMANA = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MESES_LONGOS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

// ---------- Armazenamento (localStorage com proteção) ----------
let memoria = [];
function carregar(){
  try { return JSON.parse(localStorage.getItem('vini-agendamentos') || '[]'); }
  catch(e){ return memoria; }
}
function salvar(lista){
  memoria = lista;
  try { localStorage.setItem('vini-agendamentos', JSON.stringify(lista)); } catch(e){}
}
let agendamentos = carregar();


// ---------- Feriados ----------
// Adicione aqui feriados municipais ou dias em que a barbearia não abre: 'AAAA-MM-DD': 'Nome'
const FECHADOS_EXTRAS = {
  // '2026-12-24': 'Véspera de Natal',
};
function pascoa(ano){
  const a=ano%19,b=Math.floor(ano/100),c=ano%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),
        g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,
        m=Math.floor((a+11*h+22*l)/451),mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;
  return new Date(ano,mes-1,dia);
}
const cacheFeriados = {};
function feriadosDe(ano){
  if(cacheFeriados[ano]) return cacheFeriados[ano];
  const f = {};
  const fixo = (m,d,nome) => { f[ano+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')] = nome; };
  fixo(1,1,'Ano Novo'); fixo(4,21,'Tiradentes'); fixo(5,1,'Dia do Trabalho');
  fixo(7,9,'Rev. Constitucionalista'); fixo(9,7,'Independência'); fixo(10,12,'N. Sra. Aparecida');
  fixo(11,2,'Finados'); fixo(11,15,'Proclamação da República'); fixo(11,20,'Consciência Negra'); fixo(12,25,'Natal');
  const p = pascoa(ano);
  const mov = (dias,nome) => { f[iso(new Date(p.getFullYear(),p.getMonth(),p.getDate()+dias))] = nome; };
  mov(-48,'Carnaval'); mov(-47,'Carnaval'); mov(-2,'Sexta-feira Santa'); mov(60,'Corpus Christi');
  return (cacheFeriados[ano] = f);
}
function nomeFeriado(dia){ return FECHADOS_EXTRAS[dia] || feriadosDe(Number(dia.slice(0,4)))[dia] || null; }

// ---------- Estado ----------
let diaSel = null, horaSel = null, servicoSel = SERVICOS[0].id;
const hoje = new Date();
let mesVis = {ano: hoje.getFullYear(), mes: hoje.getMonth()};

// ---------- Utilidades ----------
const $ = id => document.getElementById(id);
const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmtLonga = s => { const [y,m,d] = s.split('-').map(Number); const dt = new Date(y,m-1,d); return DIAS_SEMANA[dt.getDay()]+', '+d+' de '+MESES[m-1]; };

function ocupado(dia, hora){ return agendamentos.some(a => a.dia===dia && a.hora===hora); }
function passou(dia, hora){
  const agora = new Date();
  if(dia !== iso(agora)) return false;
  const [h] = hora.split(':').map(Number);
  return h <= agora.getHours();
}

// ---------- Renderização ----------
function renderServicos(){
  $('svc').innerHTML = SERVICOS.map(s =>
    `<label><input type="radio" name="svc" value="${s.id}" ${s.id===servicoSel?'checked':''}>${s.nome}<small>${s.info}</small></label>`
  ).join('');
  $('svc').addEventListener('change', e => { servicoSel = e.target.value; });
}

function renderCalendario(){
  const {ano,mes} = mesVis;
  $('mesTitulo').textContent = MESES_LONGOS[mes] + ' de ' + ano;
  const diff = (ano - hoje.getFullYear())*12 + (mes - hoje.getMonth());
  $('prev').disabled = diff <= 0;
  $('next').disabled = diff >= MESES_A_FRENTE;
  const hojeIso = iso(hoje);
  const total = new Date(ano, mes+1, 0).getDate();
  let html = '', primeiro = true;
  for(let n=1; n<=total; n++){
    const d = new Date(ano, mes, n);
    if(d.getDay() === 0) continue; // domingo não abre
    if(primeiro){ html += '<span></span>'.repeat(d.getDay()-1); primeiro = false; }
    const v = iso(d), fer = nomeFeriado(v), passado = v < hojeIso, ehHoje = v === hojeIso;
    const tenho = agendamentos.some(a => a.dia === v);
    const cls = ['cal-day', fer?'feriado':'', passado?'passado':'', ehHoje?'hoje':'', tenho?'agendado':''].filter(Boolean).join(' ');
    const rotulo = fer ? fer : (ehHoje ? 'hoje' : '');
    const aria = `${n} de ${MESES_LONGOS[mes]}${fer?', feriado: '+fer:''}${ehHoje?', hoje':''}${tenho?', você tem horário marcado':''}`;
    html += `<button type="button" class="${cls}" data-dia="${v}" ${(passado||fer)?'disabled':''} aria-pressed="${v===diaSel}" aria-label="${aria}">${n}${rotulo?`<small>${rotulo}</small>`:''}</button>`;
  }
  $('cal').innerHTML = html;
}

function renderHorarios(){
  if(!diaSel){ $('slots').innerHTML=''; return; }
  $('slotHint').textContent = fmtLonga(diaSel) + ' – horários disponíveis:';
  $('slots').innerHTML = HORARIOS.map(h => {
    const indisponivel = ocupado(diaSel,h) || passou(diaSel,h);
    return `<button type="button" class="slot" data-hora="${h}" ${indisponivel?'disabled':''} aria-pressed="${h===horaSel}">${h}</button>`;
  }).join('');
}

function renderMeus(){
  const futuros = agendamentos.slice().sort((a,b)=> (a.dia+a.hora).localeCompare(b.dia+b.hora));
  if(!futuros.length){ $('meus').innerHTML = '<p class="empty">Você ainda não tem agendamentos. Escolha um dia e horário acima.</p>'; return; }
  $('meus').innerHTML = futuros.map(a => {
    const s = SERVICOS.find(x=>x.id===a.servico);
    return `<div class="item"><div><b>${fmtLonga(a.dia)} às ${a.hora}</b>
      <small>${s?s.nome:''} · ${a.nome.replace(/</g,'&lt;')}</small></div>
      <button class="link" data-cancelar="${a.id}">Cancelar</button></div>`;
  }).join('');
}

// ---------- Eventos ----------
$('cal').addEventListener('click', e => {
  const b = e.target.closest('.cal-day'); if(!b || b.disabled) return;
  diaSel = b.dataset.dia; horaSel = null; renderCalendario(); renderHorarios();
});
function mudarMes(delta){
  const d = new Date(mesVis.ano, mesVis.mes + delta, 1);
  mesVis = {ano: d.getFullYear(), mes: d.getMonth()}; renderCalendario();
}
$('prev').addEventListener('click', () => mudarMes(-1));
$('next').addEventListener('click', () => mudarMes(1));
$('slots').addEventListener('click', e => {
  const b = e.target.closest('.slot'); if(!b || b.disabled) return;
  horaSel = b.dataset.hora; renderHorarios();
});
$('meus').addEventListener('click', e => {
  const b = e.target.closest('[data-cancelar]'); if(!b) return;
  salvar(agendamentos.filter(a => String(a.id) !== b.dataset.cancelar));
  agendamentos = carregar(); renderCalendario(); renderHorarios(); renderMeus(); aviso('Agendamento cancelado.');
});
$('tel').addEventListener('input', e => {
  let n = e.target.value.replace(/\D/g,'').slice(0,11);
  if(n.length>6) n = `(${n.slice(0,2)}) ${n.slice(2,n.length>10?7:6)}-${n.slice(n.length>10?7:6)}`;
  else if(n.length>2) n = `(${n.slice(0,2)}) ${n.slice(2)}`;
  e.target.value = n;
});
$('confirmar').addEventListener('click', () => {
  const nome = $('nome').value.trim(), tel = $('tel').value.trim();
  const erro = m => { $('err').textContent = m; };
  if(!diaSel) return erro('Escolha um dia.');
  if(nomeFeriado(diaSel)) return erro('Não atendemos em feriados. Escolha outro dia.');
  if(!horaSel) return erro('Escolha um horário.');
  if(nome.length < 2) return erro('Digite seu nome.');
  if(tel.replace(/\D/g,'').length < 10) return erro('Digite um WhatsApp com DDD.');
  if(ocupado(diaSel,horaSel)) return erro('Esse horário acabou de ser reservado. Escolha outro.');
  erro('');
  agendamentos = carregar();
  agendamentos.push({id:Date.now(), dia:diaSel, hora:horaSel, servico:servicoSel, nome, tel});
  salvar(agendamentos);
  const msg = 'Agendado para ' + fmtLonga(diaSel) + ' às ' + horaSel + '.';
  horaSel = null; renderCalendario(); renderHorarios(); renderMeus(); aviso(msg);
});

let t;
function aviso(m){ const el=$('toast'); el.textContent=m; el.classList.add('on'); clearTimeout(t); t=setTimeout(()=>el.classList.remove('on'),3500); }

// ---------- Início ----------
renderServicos(); renderCalendario(); renderHorarios(); renderMeus();
