addEventListener('error',e=>{const b=document.getElementById('rcErr');if(b){b.hidden=false;b.textContent='Erro no app: '+e.message+' (linha '+e.lineno+')'}});
const R=document.getElementById('rc'),$=s=>R.querySelector(s),log=$('#log'),B=R,enc=new TextEncoder(),mdec=new TextDecoder();
const ls={g:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},
 s:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},
 r:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const dev=ls.g('rc_dev',null)||(d=>(ls.s('rc_dev',d),d))(rnd(3));
const PAL=[['Oceano','#0e7c6b','#0e7490'],['Índigo','#4f46e5','#7c3aed'],['Rosa','#be185d','#e11d48'],['Laranja','#c2410c','#be123c'],['Azul','#1d4ed8','#0369a1'],['Roxo','#7c3aed','#a21caf'],['Floresta','#15803d','#0f766e'],['Grafite','#374151','#1f2937']];
const EMO='😀 😂 🥰 😍 😎 🤔 😢 😭 😡 👍 👎 🙏 👏 🙌 🔥 ❤️ 💔 🎉 ✅ ❌ ⚠️ 📡 📻 📶 🆘 📍 ☀️ 🌧️ 🍕 ☕ 🚗 🏠'.split(' ');
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const key=n=>n.toLowerCase();
const pc=i=>PAL[(i|0)&7];
const seen=new Set(),peers={};
let acc=null,cts=[],hist={},unread={},cur='room',amode='new',seq=0,saveT=0,reply=null,aC=Math.floor(Math.random()*8),pC=0,rs={day:'',from:'',ts:0};
let S={theme:'auto',acc:0,fs:1,snd:1,vib:1,ntf:0,time:1,...ls.g('rc_set',{})};
let port=null,writer=null,rd=null,loop=null,rfOk=false;
const saveS=()=>ls.s('rc_set',S);
const room=()=>$('#room').value.trim().slice(0,30)||'geral';
const near=()=>log.scrollHeight-log.scrollTop-log.clientHeight<80;
const toEnd=()=>{requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight})};
const say=(id,t,ok)=>{const e=$(id);e.className=ok?'okm':'no';e.textContent=t};
const chip=(id,on)=>{$(id).classList.toggle('on',on);cnt()};
const warn=t=>{const b=$('#rcErr');b.hidden=false;b.textContent=t};

/* ---------- viewport (teclado mobile e telas variadas) ---------- */
function syncViewport(){
  const vv=window.visualViewport;
  const h=vv?Math.round(vv.height):window.innerHeight;
  if(h>0)R.style.setProperty('--vh',h+'px');
  if(!B.classList.contains('in')||B.classList.contains('cts')||B.classList.contains('set'))return;
  if(document.activeElement===$('#txt')||near())toEnd();
}
if(window.visualViewport){
  window.visualViewport.addEventListener('resize',syncViewport);
  window.visualViewport.addEventListener('scroll',syncViewport);
}
addEventListener('resize',syncViewport);
syncViewport();

for(const [id,k] of [['room','rc_room'],['baud','rc_baud']]){
  const e=$('#'+id),v=ls.g(k,null);if(v!=null)e.value=v;e.addEventListener('change',()=>ls.s(k,e.value));
}

/* ---------- aparência e ajustes ---------- */
function pal(box,get,set){
  const mark=()=>[...box.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===get()));
  PAL.forEach((p,i)=>{const b=el('button');b.type='button';b.title=p[0];b.setAttribute('aria-label',p[0]);b.style.background=`linear-gradient(135deg,${p[1]},${p[2]})`;b.onclick=()=>{set(i);mark()};box.append(b)});
  box.mark=mark;mark();
}
const seg=(id,v)=>[...$(id).children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));
function applyUI(){
  const dark=S.theme==='dark'||(S.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  R.dataset.theme=dark?'dark':'light';
  const p=pc(S.acc);R.style.setProperty('--me',p[1]);R.style.setProperty('--me2',p[2]);
  R.style.setProperty('--fs',['14px','16px','18px'][S.fs]||'16px');
  seg('#sTheme',S.theme);seg('#sFs',String(S.fs));$('#sPal').mark();
  for(const [id,k] of [['#sSnd','snd'],['#sVib','vib'],['#sNtf','ntf'],['#sTime','time']])$(id).checked=!!S[k];
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(S.theme==='auto')applyUI()});
$('#sTheme').onclick=e=>{const b=e.target.closest('button');if(b){S.theme=b.dataset.v;saveS();applyUI()}};
$('#sFs').onclick=e=>{const b=e.target.closest('button');if(b){S.fs=+b.dataset.v;saveS();applyUI()}};
for(const [id,k] of [['#sSnd','snd'],['#sVib','vib'],['#sNtf','ntf'],['#sTime','time']])$(id).onchange=async e=>{
  S[k]=e.target.checked?1:0;
  if(k==='ntf'&&S.ntf){
    if(!('Notification' in window)){S.ntf=0;e.target.checked=false}
    else if(Notification.permission!=='granted'){const p=await Notification.requestPermission();if(p!=='granted'){S.ntf=0;e.target.checked=false}}
  }
  saveS();if(k==='time')redraw();
};
pal($('#aPal'),()=>aC,i=>{aC=i});
pal($('#sPal'),()=>S.acc,i=>{S.acc=i;saveS();applyUI()});
pal($('#pPal'),()=>pC,i=>{pC=i});

/* ---------- mensagens: desenho ---------- */
function avatar(n,c,cls){
  const a=el('span','av '+(cls||''),([...(n||'?').trim()][0]||'?').toUpperCase());
  a.style.background=`linear-gradient(135deg,${pc(c)[1]},${pc(c)[2]})`;return a;
}
function sys(t){log.append(el('div','sys',t));rs.from='';toEnd()}
const dayLabel=ts=>{
  const d=new Date(ts),t=new Date();
  if(d.toDateString()===t.toDateString())return'Hoje';
  t.setDate(t.getDate()-1);
  return d.toDateString()===t.toDateString()?'Ontem':d.toLocaleDateString([],{day:'2-digit',month:'short'});
};
const mentionsMe=t=>acc&&new RegExp('@'+acc.nick+'(?![a-z0-9_])','i').test(t);
function rich(t){
  const f=document.createDocumentFragment(),re=/(https?:\/\/[^\s<]+)|(@[a-z0-9_]{3,16})/gi;let i=0,x;
  while((x=re.exec(t))){
    if(x.index>i)f.append(t.slice(i,x.index));
    if(x[1]){const a=el('a','',x[1]);a.href=x[1];a.target='_blank';a.rel='noopener noreferrer';f.append(a)}
    else{const n=x[2].slice(1),s=el('span','mn'+(acc&&key(n)===key(acc.nick)?' eu':''),x[2]);s.onclick=()=>openPeer(n);f.append(s)}
    i=re.lastIndex;
  }
  if(i<t.length)f.append(t.slice(i));
  return f;
}
function addBubble(x,box){
  box=box||log;
  const {m,me,via,ts}=x,day=new Date(ts).toDateString();
  if(day!==rs.day){rs.day=day;rs.from='';box.append(el('div','day',dayLabel(ts)))}
  const who=me?'me':key(m.f),same=who===rs.from&&ts-rs.ts<120000;
  rs.from=who;rs.ts=ts;
  const row=el('div','mr'+(me?' me':'')+(same?' cont':'')),d=el('div','m'+(me?' me':'')+(!me&&mentionsMe(m.t)?' ment':''));
  d.style.setProperty('--pc',pc(m.c)[1]);
  if(!me&&cur==='room'){row.append(same?el('span','sp'):avatar(m.n||m.f,m.c,'sm'));if(!same)d.append(el('div','who',(m.n||m.f)+' · @'+m.f))}
  if(m.q){const q=el('div','q');q.append(el('b','','@'+m.q.f),el('span','',m.q.t));d.append(q)}
  const body=el('div');body.append(rich(m.t));d.append(body);
  const tm=S.time?new Date(ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · ':'';
  d.append(el('div','meta '+(via==='rf'?'rf':'net'),tm+(via==='rf'?'rádio':'internet')));
  d.onclick=e=>{if(!e.target.closest('a,.mn'))openMenu(x,row)};
  row.append(d);box.append(row);
}
function redraw(){
  rs={day:'',from:'',ts:0};
  const f=document.createDocumentFragment();
  (hist[cur]||[]).forEach(x=>{if(cur!=='room'||x.m.r===room())addBubble(x,f)});
  log.replaceChildren(f);toEnd();
}
function closeMenu(){$('#menu').hidden=true}
function openMenu(x,row){
  const sh=$('#sheet');sh.replaceChildren(el('div','pv',(x.me?'Você':x.m.n)+': '+x.m.t.slice(0,90)));
  const add=(t,fn,c)=>{const b=el('button',c||'',t);b.type='button';b.onclick=()=>{closeMenu();fn()};sh.append(b)};
  add('Responder',()=>setReply(x));
  add('Copiar texto',()=>navigator.clipboard?.writeText(x.m.t).catch(()=>{}));
  if(!x.me)add('Mencionar @'+x.m.f,()=>ins('@'+x.m.f+' '));
  add('Apagar para mim',()=>{hist[cur]=(hist[cur]||[]).filter(y=>y!==x);saveHist();redraw()},'dng');
  add('Cancelar',()=>{});
  $('#menu').hidden=false;
}
$('#menu').onclick=e=>{if(e.target.id==='menu')closeMenu()};
addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(!$('#menu').hidden){closeMenu();return}
  if(!$('#emo').hidden){$('#emo').hidden=true;return}
  if(B.classList.contains('set')||B.classList.contains('cts'))openChat(cur);
});
function setReply(x){
  reply={f:x.me?acc.nick:x.m.f,t:x.m.t};
  $('#repW').textContent='Respondendo a @'+reply.f;$('#repT').textContent=reply.t;
  $('#rep').hidden=false;$('#txt').focus();cnt();
}
function clearReply(){reply=null;$('#rep').hidden=true;cnt()}
$('#repX').onclick=clearReply;

/* ---------- compositor: emoji, @menção, contador ---------- */
function ins(s){
  const t=$('#txt'),a=t.selectionStart??t.value.length,b=t.selectionEnd??a;
  t.value=t.value.slice(0,a)+s+t.value.slice(b);t.focus();t.selectionStart=t.selectionEnd=a+s.length;cnt();
}
EMO.forEach(e=>{const b=el('button','',e);b.type='button';b.onclick=()=>ins(e);$('#emo').append(b)});
$('#btEmo').onclick=()=>{$('#emo').hidden=!$('#emo').hidden;if(!$('#emo').hidden)toEnd()};
$('#txt').addEventListener('focus',()=>{if(!$('#emo').hidden)$('#emo').hidden=true;toEnd()});
function suggest(){
  const t=$('#txt'),pre=t.value.slice(0,t.selectionStart),m=/@([a-z0-9_]*)$/i.exec(pre),box=$('#sug');
  if(!m||!acc){box.hidden=true;return}
  const q=m[1].toLowerCase(),pool=new Map();
  cts.forEach(c=>pool.set(c.k,c.nick));Object.values(peers).forEach(p=>pool.set(p.k,p.nick));
  pool.delete(key(acc.nick));
  const r=[...pool].filter(([k])=>k.startsWith(q)).slice(0,6);
  box.replaceChildren(...r.map(([k,n])=>{
    const b=el('button','','@'+n);b.type='button';
    b.onclick=()=>{const v=t.value,i=t.selectionStart-m[0].length;t.value=v.slice(0,i)+'@'+n+' '+v.slice(t.selectionStart);t.focus();box.hidden=true;cnt()};
    return b;
  }));
  box.hidden=!r.length;
}
function mkMsg(t,draft){
  const m={i:draft?'x'.repeat(15):dev+Date.now().toString(36)+(seq++).toString(36),f:acc.nick,n:acc.name,c:acc.c,r:room(),t};
  if(cur!=='room')m.to=cur;
  if(reply)m.q={f:reply.f,t:reply.t.slice(0,30)};
  return m;
}
function cnt(){
  const c=$('#cnt'),t=$('#txt').value;
  if(!acc||mqOk||!rfOk||!t){c.hidden=true;return}
  const n=enc.encode(JSON.stringify(mkMsg(t,1))+'\n').length;
  c.hidden=false;c.textContent=n+' / 230 bytes (rádio)';c.className=n>230?'no':'';
}
$('#txt').oninput=()=>{suggest();cnt()};

/* ---------- recebimento ---------- */
function clean(o){
  if(!o||typeof o!=='object')return null;
  const s=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const m={i:s(o.i,24),f:s(o.f,16),n:s(o.n,30),r:s(o.r,30),t:s(o.t,1000),c:(+o.c||0)&7};
  if(o.to!==undefined){m.to=s(o.to,16).toLowerCase();if(!nickOk(m.to))return null}
  if(o.q&&typeof o.q==='object')m.q={f:s(o.q.f,16),t:s(o.q.t,60)};
  if(!m.i||!m.t||!nickOk(m.f))return null;
  m.n=m.n||m.f;return m;
}
function receive(raw,via){
  let o;try{o=JSON.parse(raw)}catch(e){return}
  const m=clean(o);
  if(!acc||!m||seen.has(m.i)||m.i.startsWith(dev)||key(m.f)===key(acc.nick))return;
  if(m.to){if(m.to!==key(acc.nick))return}else if(m.r!==room())return;
  seen.add(m.i);if(seen.size>2000)seen.delete(seen.values().next().value);
  incoming(m,via);
}
function incoming(m,via){
  const k=key(m.f),p=peers[k]={k,nick:m.f,name:m.n,c:m.c},c=ctOf(k);
  if(c){if(c.nick!==p.nick||c.name!==p.name||c.c!==p.c){Object.assign(c,{nick:p.nick,name:p.name,c:p.c});saveCts()}}
  else if(m.to)addContact(p);
  addMsg(m.to?k:'room',m,false,via);
}
function addMsg(k,m,me,via){
  const x={m,me,via,ts:Date.now()},h=hist[k]=hist[k]||[];
  h.push(x);if(h.length>200)h.shift();
  clearTimeout(saveT);saveT=setTimeout(saveHist,400);
  const viewing=k===cur&&!B.classList.contains('cts')&&!B.classList.contains('set');
  if(viewing){const e=me||near();addBubble(x);if(e)toEnd()}
  else if(!me){unread[k]=(unread[k]||0)+1;badge();renderCts()}
  if(!me)alertMsg(m,viewing);
}
const beep=()=>{try{const a=beep.c||(beep.c=new AudioContext()),o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.05;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.12)}catch(e){}};
function alertMsg(m,viewing){
  if(viewing&&!document.hidden)return;
  const ment=mentionsMe(m.t);
  if(S.snd)beep();
  if(S.vib&&navigator.vibrate)navigator.vibrate(ment?[80,60,80]:60);
  if(S.ntf&&document.hidden&&'Notification' in window&&Notification.permission==='granted'){
    try{new Notification((ment?'Mencionou você · ':'')+m.n,{body:m.t.slice(0,100),tag:'rc'})}catch(e){}
  }
}

/* ---------- internet (MQTT público, reconecta sozinha) ---------- */
const MQ=['wss://broker.emqx.io:8084/mqtt'];
let mq=null,mqOk=false,mqWant=false,mqTry=0,mqTimer=0,mqPing=0;const mqSt={b:new Uint8Array(0)};
const mqStr=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b]};
const mqLen=n=>{const r=[];do{let d=n%128;n=Math.floor(n/128);if(n)d|=128;r.push(d)}while(n);return r};
const mqPkt=(t,f,body)=>new Uint8Array([t<<4|f,...mqLen(body.length),...body]);
const rTopic=()=>'rc1/r/'+encodeURIComponent(room());
const uTopic=()=>'rc1/u/'+encodeURIComponent(key(acc.nick));
function mqParse(st,d,cb){
  const n=new Uint8Array(st.b.length+d.length);n.set(st.b);n.set(d,st.b.length);st.b=n;
  for(;;){
    const u=st.b;if(u.length<2)return;
    let len=0,mul=1,i=1,x;
    do{if(i>=u.length)return;x=u[i++];len+=(x&127)*mul;mul*=128}while(x&128);
    if(u.length<i+len)return;
    st.b=u.slice(i+len);cb(u[0]>>4,u[0],u.slice(i,i+len));
  }
}
const mqTopicOf=(first,b)=>{const tl=b[0]<<8|b[1];return[mdec.decode(b.subarray(2,2+tl)),mdec.decode(b.subarray(2+tl+((first>>1&3)?2:0)))]};
function mqPub(m){
  if(!mqOk)return false;
  try{mq.send(mqPkt(3,0,[...mqStr(m.to?'rc1/u/'+encodeURIComponent(m.to):rTopic()),...enc.encode(JSON.stringify(m))]));return true}catch(e){return false}
}
function mqStop(){
  mqWant=false;clearTimeout(mqTimer);clearInterval(mqPing);
  if(mq){mq.onclose=null;try{mq.close()}catch(e){}}
  mq=null;mqOk=false;chip('#chNet',false);
}
function mqReady(){
  mqOk=true;mqTry=0;chip('#chNet',true);sys('Internet conectada.');
  mq.send(mqPkt(8,2,[0,1,...mqStr(rTopic()),0,...mqStr(uTopic()),0]));
  clearInterval(mqPing);const w=mq;
  mqPing=setInterval(()=>{try{w.send(new Uint8Array([192,0]))}catch(e){}},30000);
}
function mqOpen(){
  clearTimeout(mqTimer);clearInterval(mqPing);
  if(!acc)return;
  const u=MQ[mqTry%MQ.length];
  mqWant=true;mqOk=false;chip('#chNet',false);
  if(mq){mq.onclose=null;try{mq.close()}catch(e){}}
  let w;try{w=mq=new WebSocket(u,'mqtt')}catch(e){mqWant=false;return}
  w.binaryType='arraybuffer';mqSt.b=new Uint8Array(0);
  w.onopen=()=>w.send(mqPkt(1,0,[...mqStr('MQTT'),4,2,0,60,...mqStr('rc'+dev+rnd(2))]));
  w.onmessage=e=>{if(e.data instanceof ArrayBuffer)mqParse(mqSt,new Uint8Array(e.data),(t,first,body)=>{
    if(t===2){if(body[1]===0)mqReady();else if(mq)mq.close()}
    else if(t===3)receive(mqTopicOf(first,body)[1],'net');
  })};
  w.onclose=()=>{
    if(w!==mq)return;
    const was=mqOk;mqOk=false;chip('#chNet',false);clearInterval(mqPing);
    if(was)sys(rfOk?'Sem internet. Usando o rádio.':'Sem internet.');
    if(mqWant)mqTimer=setTimeout(mqOpen,Math.min(30000,1000*2**mqTry++));
  };
}
addEventListener('online',()=>{if(mqWant&&!mqOk){mqTry=0;mqOpen()}});

/* ---------- registro online de nomes (best-effort, mensagens retidas) ---------- */
function mqOnce(subs,pubs,ms){
  return new Promise(res=>{
    const got={},st={b:new Uint8Array(0)};let ok=false,done=false,t,w;
    try{w=new WebSocket(MQ[0],'mqtt')}catch(e){return res(null)}
    w.binaryType='arraybuffer';
    const fin=()=>{if(done)return;done=true;clearTimeout(t);setTimeout(()=>{try{w.close()}catch(e){}},150);res(ok?got:null)};
    t=setTimeout(fin,4000);
    w.onopen=()=>w.send(mqPkt(1,0,[...mqStr('MQTT'),4,2,0,10,...mqStr('rcx'+rnd(3))]));
    w.onclose=w.onerror=fin;
    w.onmessage=e=>{if(e.data instanceof ArrayBuffer)mqParse(st,new Uint8Array(e.data),(ty,first,b)=>{
      if(ty===2){
        if(b[1]!==0)return fin();
        ok=true;clearTimeout(t);
        if(subs.length)w.send(mqPkt(8,2,[0,1,...subs.flatMap(s=>[...mqStr(s),0])]));
        t=setTimeout(()=>{pubs.forEach(p=>w.send(mqPkt(3,1,[...mqStr(p.t),...enc.encode(p.p)])));fin()},ms);
      }else if(ty===3){const [tp,pl]=mqTopicOf(first,b);got[tp]=pl}
    })};
  });
}
const kName=n=>'rc1/reg/n/'+encodeURIComponent(norm(n));
const kNick=n=>'rc1/reg/k/'+encodeURIComponent(norm(n));
const regKeys=a=>[kName(a.name),kNick(a.nick)];
async function regCheck(name,nick,uid){
  const kn=kName(name),kk=kNick(nick),g=await mqOnce([kn,kk],[],2200);
  if(!g)return null;
  const other=t=>{if(!g[t])return false;try{return JSON.parse(g[t]).o!==uid}catch(e){return true}};
  return{name:other(kn),nick:other(kk)};
}
const regPut=(a,old)=>{
  const nk=regKeys(a),rel=old?regKeys(old).filter(t=>!nk.includes(t)):[];
  return mqOnce([],[...rel.map(t=>({t,p:''})),...nk.map(t=>({t,p:JSON.stringify({o:a.uid})}))],0);
};
async function regSync(a){
  const r=await regCheck(a.name,a.nick,a.uid);
  if(!r||acc!==a)return;
  if(r.name||r.nick){a.conflict=true;saveAcc(a);fillProfile();warn('Outra pessoa já usa o mesmo nome ou apelido que você. Troque em Ajustes > Meu perfil.')}
  else{a.conflict=false;a.reg=!!await regPut(a);saveAcc(a);fillProfile()}
}

/* ---------- rádio (LoRa via Web Serial) ---------- */
async function rfStop(msg,fromLoop){
  const p=port;port=null;rfOk=false;chip('#chRf',false);
  try{await rd?.cancel()}catch(e){}
  if(!fromLoop)try{await loop}catch(e){}
  try{writer?.releaseLock()}catch(e){}writer=null;
  try{await p?.close()}catch(e){}
  if(msg)sys(msg);
}
const freq=()=>{const f=parseFloat($('#freq').value);return f>=915&&f<=928?f:915};
const rfLabel=()=>{$('#rfLabel').textContent='Rádio '+freq().toFixed(1)+' MHz'};
async function rfCfg(){if(rfOk)try{await writer.write(enc.encode(JSON.stringify({cfg:'freq',mhz:freq()})+'\n'))}catch(e){}}
async function rfOpen(p){
  await p.open({baudRate:+$('#baud').value||115200});
  port=p;writer=p.writable.getWriter();rfOk=true;chip('#chRf',true);
  sys('Rádio conectado em '+freq().toFixed(1)+' MHz.');loop=readLoop(p);await rfCfg();
}
$('#btRf').onclick=async()=>{
  if(!('serial' in navigator)){say('#fErr','Web Serial não disponível neste navegador/dispositivo.');return}
  try{if(port)await rfStop();await rfOpen(await navigator.serial.requestPort())}
  catch(e){if(e.name!=='NotFoundError')say('#fErr','Rádio não conectado: '+e.message)}
};
async function rfAuto(){
  if(!('serial' in navigator)||port)return;
  try{const[p]=await navigator.serial.getPorts();if(p)await rfOpen(p)}catch(e){}
}
$('#fSet').onclick=async()=>{
  const v=parseFloat($('#freq').value);
  if(!(v>=915&&v<=928)){say('#fErr','Use uma frequência entre 915 e 928 MHz.');return}
  $('#freq').value=v.toFixed(1);ls.s('rc_freq',v);rfLabel();
  if(rfOk){await rfCfg();say('#fErr','Frequência aplicada: '+v.toFixed(1)+' MHz.',1)}
  else say('#fErr','Frequência salva: '+v.toFixed(1)+' MHz. Vale quando o rádio conectar.',1);
};
$('#fReset').onclick=()=>{$('#freq').value='915.0';$('#fSet').click()};
{const v=ls.g('rc_freq',null);if(v!=null)$('#freq').value=(+v).toFixed(1)}
rfLabel();
async function readLoop(p){
  const dec=new TextDecoder();let buf='';rd=p.readable.getReader();
  try{for(;;){
    const{value,done}=await rd.read();if(done)break;
    buf+=dec.decode(value,{stream:true});
    let i;while((i=buf.indexOf('\n'))>=0){
      const l=buf.slice(0,i);buf=buf.slice(i+1);
      const j=l.indexOf('{');if(j>=0)receive(l.slice(j).trim(),'rf');
    }
    if(buf.length>2000)buf='';
  }}catch(e){}
  try{rd.releaseLock()}catch(e){}rd=null;
  if(port===p)await rfStop('Rádio desconectado.',true);
}
async function sendRf(m){
  const l=enc.encode(JSON.stringify(m)+'\n');
  if(l.length>230){sys('Mensagem longa demais para o rádio (limite de ~230 bytes no total).');return false}
  try{await writer.write(l);return true}catch(e){sys('Falha ao enviar pelo rádio.');return false}
}
if(!('serial' in navigator)){const b=$('#btRf');b.disabled=true;b.textContent='Rádio USB indisponível neste aparelho/navegador'}
else navigator.serial.addEventListener('connect',()=>{if(acc&&!port)rfAuto()});

/* ---------- envio ---------- */
$('#f').onsubmit=async e=>{
  e.preventDefault();
  const t=$('#txt').value.trim();if(!t||!acc)return;
  const m=mkMsg(t);let via=null;
  if(mqOk&&mqPub(m))via='net';
  else if(rfOk&&await sendRf(m))via='rf';
  if(!via){if(!mqOk&&!rfOk)sys('Sem internet e sem rádio. Conecte a antena em Ajustes.');return}
  seen.add(m.i);addMsg(cur,m,true,via);
  $('#txt').value='';$('#sug').hidden=true;$('#emo').hidden=true;clearReply();toEnd();
};

/* ---------- contas ---------- */
const loadDb=()=>ls.g('rc_db',null)||{n:1,a:[]};
const saveDb=d=>ls.s('rc_db',d);
function saveAcc(a){const db=loadDb(),i=db.a.findIndex(x=>x.id===a.id);if(i>=0){db.a[i]=a;saveDb(db)}}
async function hashPw(pw,salt,v){
  if(!v)return hex(await crypto.subtle.digest('SHA-256',enc.encode(salt+pw)));
  const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:120000,hash:'SHA-256'},k,256));
}
async function setPw(a,pw){a.v=2;a.salt=rnd(16);a.hash=await hashPw(pw,a.salt,2)}
const checkPw=async(a,pw)=>a.hash===await hashPw(pw,a.salt,a.v);
const nickOk=n=>/^[a-z0-9_]{3,16}$/i.test(n);
const taken=(db,o,skip)=>db.a.some(a=>a.id!==skip&&((o.name&&norm(a.name)===norm(o.name))||(o.nick&&norm(a.nick)===norm(o.nick))));
const hint=(id,t,ok)=>{const h=$(id);h.textContent=t;h.className=t?(ok?'ok':'no'):''};
function live(){
  if(amode!=='new')return;
  const db=loadDb(),n=$('#aName').value.trim(),k=$('#aNick').value.trim();
  if(n){const t=taken(db,{name:n});hint('#hName',t?'Esse nome já está em uso.':'Nome livre ✓',!t)}else hint('#hName','');
  if(k){const o=nickOk(k),t=taken(db,{nick:k});hint('#hNick',!o?'3 a 16 letras, números ou _':t?'Esse apelido já está em uso.':'Apelido livre ✓',o&&!t)}else hint('#hNick','');
}
function meter(){
  const p=$('#aPass').value,m=$('#aMeter');m.hidden=amode!=='new'||!p;
  let s=0;if(p.length>=6)s++;if(p.length>=10)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p)&&(/[^\w\s]|_/.test(p)||p.length>=8))s++;
  const i=m.firstElementChild;i.style.width=s*25+'%';i.style.background=s<3?(s<2?'var(--bad)':'var(--rf)'):'var(--ok)';
}
$('#aName').oninput=$('#aNick').oninput=live;$('#aPass').oninput=meter;
$('#aEye').onclick=()=>{const h=$('#aPass').type==='password';$('#aPass').type=$('#aPass2').type=h?'text':'password';$('#aEye').textContent=h?'Ocultar':'Mostrar'};
function renderAccs(){
  const db=loadDb(),box=$('#acList');
  box.replaceChildren(...db.a.map(a=>{
    const b=el('button');b.type='button';b.append(avatar(a.name,a.c,''),el('span','',a.nick));
    b.onclick=()=>{$('#aNick').value=a.nick;$('#aPass').focus()};return b;
  }));
  box.hidden=amode!=='in'||!db.a.length;
}
function setMode(m){
  amode=m;
  $('#tabNew').classList.toggle('act',m==='new');$('#tabIn').classList.toggle('act',m==='in');
  for(const id of['#fName','#fPal','#fPass2'])$(id).hidden=m!=='new';
  $('#aGo').textContent=m==='new'?'Criar conta':'Entrar';$('#aErr').textContent='';
  hint('#hName','');hint('#hNick','');renderAccs();meter();live();
}
$('#tabNew').onclick=()=>setMode('new');$('#tabIn').onclick=()=>setMode('in');
for(const id of['aName','aNick','aPass','aPass2'])$('#'+id).onkeydown=e=>{if(e.key==='Enter')$('#aGo').click()};

function fillProfile(){
  $('#pId').textContent='Conta nº '+acc.id;
  $('#pReg').textContent=acc.reg?'✓ Nome e apelido reservados online':acc.conflict?'⚠ Nome ou apelido em conflito: troque':'Só neste aparelho (sem internet para reservar)';
  $('#pAv').replaceChildren(avatar(acc.name,acc.c,'big'));
  $('#pName').value=acc.name;$('#pNick').value=acc.nick;pC=acc.c;$('#pPal').mark();
  $('#pNew').value=$('#pCur').value='';for(const i of['#pErr','#dErr'])$(i).textContent='';
}
function enter(a){
  a.uid=a.uid||rnd(8);a.c=a.c|0;saveAcc(a);
  acc=a;ls.s('rc_s',a.id);B.classList.add('in');fillProfile();
  cts=ls.g('rc_c_'+a.id,[]).filter(c=>c.k);hist=ls.g('rc_h_'+a.id,{});unread={};
  for(const k in peers)delete peers[k];
  (hist.room||[]).forEach(x=>{const f=x.m&&x.m.f;if(!x.me&&f)peers[key(f)]={k:key(f),nick:f,name:x.m.n||f,c:x.m.c|0}});
  openChat('room');
  sys('Olá, '+a.name+'! Conectando à internet e ao rádio...');
  mqTry=0;mqOpen();rfAuto();
  if(!a.reg)regSync(a);
}
$('#aGo').onclick=async()=>{
  const err=$('#aErr'),btn=$('#aGo');err.textContent='';
  const nick=$('#aNick').value.trim(),pw=$('#aPass').value,db=loadDb();
  if(!nickOk(nick)){err.textContent='Apelido: 3 a 16 letras, números ou _.';return}
  if(!window.crypto||!crypto.subtle){err.textContent='Abra o app em HTTPS ou como arquivo local.';return}
  btn.disabled=true;
  try{
    if(amode==='new'){
      const name=$('#aName').value.trim().replace(/\s+/g,' ');
      if(name.length<2){err.textContent='Digite seu nome.';return}
      if(pw.length<6){err.textContent='A senha precisa ter 6 caracteres ou mais.';return}
      if(pw!==$('#aPass2').value){err.textContent='As senhas não conferem.';return}
      if(taken(db,{name})){err.textContent='Já existe alguém com esse nome. Escolha outro.';return}
      if(taken(db,{nick})){err.textContent='Esse apelido já existe. Escolha outro.';return}
      btn.textContent='Verificando...';
      const a={id:String(db.n++).padStart(6,'0'),name,nick,uid:rnd(8),c:aC},r=await regCheck(name,nick,a.uid);
      if(r&&r.name){err.textContent='Esse nome já está em uso por outra pessoa. Escolha outro.';return}
      if(r&&r.nick){err.textContent='Esse apelido já está em uso por outra pessoa. Escolha outro.';return}
      await setPw(a,pw);a.reg=r?!!await regPut(a):false;db.a.push(a);
      if(!saveDb(db)){err.textContent='Não foi possível salvar a conta neste navegador.';return}
      enter(a);
    }else{
      const a=db.a.find(x=>norm(x.nick)===norm(nick));
      if(!a||!await checkPw(a,pw)){err.textContent='Apelido ou senha incorretos.';return}
      if(!a.v){await setPw(a,pw);saveDb(db)}
      enter(a);
    }
    $('#aPass').value=$('#aPass2').value='';
  }finally{btn.disabled=false;btn.textContent=amode==='new'?'Criar conta':'Entrar'}
};
$('#pSave').onclick=async()=>{
  const btn=$('#pSave');say('#pErr','');
  const name=$('#pName').value.trim().replace(/\s+/g,' '),nick=$('#pNick').value.trim(),np=$('#pNew').value;
  const db=loadDb(),a=db.a.find(x=>x.id===acc.id);
  if(!a||!await checkPw(a,$('#pCur').value))return say('#pErr','Senha atual incorreta.');
  if(name.length<2)return say('#pErr','Digite seu nome.');
  if(!nickOk(nick))return say('#pErr','Apelido: 3 a 16 letras, números ou _.');
  if(taken(db,{name,nick},a.id))return say('#pErr','Já existe alguém com esse nome ou apelido neste aparelho.');
  if(np&&np.length<6)return say('#pErr','A nova senha precisa ter 6 caracteres ou mais.');
  btn.disabled=true;
  try{
    const old={name:a.name,nick:a.nick},changed=norm(name)!==norm(old.name)||norm(nick)!==norm(old.nick);
    let r=null;
    if(changed){r=await regCheck(name,nick,a.uid);if(r&&(r.name||r.nick))return say('#pErr','Esse nome ou apelido já está em uso por outra pessoa.')}
    const cur0=$('#pCur').value;
    a.name=name;a.nick=nick;a.c=pC;await setPw(a,np||cur0);
    if(changed){a.reg=r?!!await regPut(a,a.reg?old:null):false;a.conflict=false}
    if(!saveDb(db))return say('#pErr','Não foi possível salvar.');
    acc=a;fillProfile();if(changed&&mqWant)mqOpen();
    say('#pErr','Perfil salvo ✓',1);
  }finally{btn.disabled=false}
};
async function logout(){
  clearTimeout(saveT);saveHist();ls.r('rc_s');mqStop();
  if(port)await rfStop();
  acc=null;cts=[];hist={};unread={};clearReply();badge();log.replaceChildren();$('#rcErr').hidden=true;
  B.classList.remove('in','cts','set');setMode('in');
}
$('#pOut').onclick=logout;
function arm(b,txt,fn){
  if(!b.dataset.ok){b.dataset.ok=1;const o=b.textContent;b.textContent=txt;setTimeout(()=>{delete b.dataset.ok;b.textContent=o},4000);return}
  delete b.dataset.ok;fn();
}
$('#dClr').onclick=e=>arm(e.target,'Toque de novo para apagar',()=>{
  hist={};unread={};saveHist();badge();redraw();e.target.textContent='Apagar conversas deste aparelho';say('#dErr','Conversas apagadas ✓',1);
});
$('#dDel').onclick=async e=>{
  const b=e.target,db=loadDb(),a=db.a.find(x=>x.id===acc.id);
  if(!a||!await checkPw(a,$('#pCur').value))return say('#dErr','Digite a senha atual em "Meu perfil" para excluir.');
  arm(b,'Toque de novo para EXCLUIR',async()=>{
    if(a.reg)await mqOnce([],regKeys(a).map(t=>({t,p:''})),0);
    db.a=db.a.filter(x=>x.id!==a.id);saveDb(db);ls.r('rc_c_'+a.id);ls.r('rc_h_'+a.id);
    b.textContent='Excluir minha conta';await logout();
  });
};

/* ---------- busca de perfil e contatos ---------- */
async function findProfile(query){
  const q=query.trim().replace(/^@/,'');
  if(!q)return{ok:false,msg:'Digite um nome, apelido ou ID.'};
  const db=loadDb(),nq=norm(q);
  const localPool=[];
  db.a.forEach(a=>localPool.push({k:key(a.nick),nick:a.nick,name:a.name,c:a.c|0,id:a.id,src:'local'}));
  Object.values(peers).forEach(p=>{
    if(!localPool.some(x=>x.k===p.k))localPool.push({...p,src:'seen'});
  });

  if(/^\d{1,6}$/.test(q)){
    const id=q.padStart(6,'0');
    const hit=localPool.find(x=>x.id===id);
    return hit?{ok:true,profile:hit}:{ok:false,msg:'Nenhum perfil com ID '+id+' encontrado neste aparelho.'};
  }

  let matches=localPool.filter(x=>norm(x.nick)===nq||norm(x.name)===nq);
  if(!matches.length&&nq.length>1){
    matches=localPool.filter(x=>norm(x.nick).includes(nq)||norm(x.name).includes(nq));
  }
  if(matches.length>1){
    return{ok:false,msg:'Vários perfis encontrados. Digite o apelido exato.'};
  }
  if(matches.length===1){
    return{ok:true,profile:matches[0]};
  }

  if(!nickOk(q)){
    return{ok:false,msg:'Perfil "'+q+'" não encontrado.'};
  }

  const nickTopic=kNick(q),nameTopic=kName(q);
  const found=await mqOnce([nickTopic,nameTopic],[],2200);
  if(found){
    const rawReg=found[nickTopic]||found[nameTopic];
    if(rawReg){
      try{
        const parsed=JSON.parse(rawReg);
        if(parsed&&parsed.o){
          return{ok:true,profile:{k:key(q),nick:q,name:q,c:0,uid:parsed.o,src:'mqtt'}};
        }
      }catch(e){}
    }
    return{ok:false,msg:'Perfil "@'+q+'" não encontrado.'};
  }

  return{ok:false,msg:'Não foi possível confirmar "@'+q+'" online agora. Tente com internet ou fale na sala/rádio primeiro.'};
}

const saveCts=()=>acc&&ls.s('rc_c_'+acc.id,cts);
const saveHist=()=>acc&&ls.s('rc_h_'+acc.id,hist);
const ctOf=k=>cts.find(c=>c.k===k);
const addContact=p=>{
  if(!ctOf(p.k)){
    cts.push({k:p.k,nick:p.nick,name:p.name,c:p.c|0,uid:p.uid||''});
    saveCts();
  }
};
function badge(){
  const n=Object.values(unread).reduce((a,b)=>a+b,0);
  $('#btCts').dataset.n=n;document.title=(n?'('+n+') ':'')+'RadioChat';
}
function openChat(k){
  cur=k;unread[k]=0;badge();clearReply();
  const c=ctOf(k),nm=k==='room'?'Sala '+room():c?c.name:'@'+k;
  $('#title').textContent=nm;
  $('#sub').textContent=k==='room'?'Conversa em grupo':'@'+(c?c.nick:k);
  $('#av').replaceChildren(avatar(k==='room'?'#':nm,k==='room'?S.acc:c?c.c:0,''));
  redraw();B.classList.remove('cts','set');toEnd();
}
async function openPeer(n){
  const k=key(n);if(acc&&k===key(acc.nick))return;
  if(ctOf(k)){openChat(k);return}
  if(peers[k]){addContact(peers[k]);openChat(k);return}
  const res=await findProfile(n);
  if(!res.ok){sys(res.msg);return}
  addContact(res.profile);
  openChat(res.profile.k);
}
function renderCts(){
  const f=document.createDocumentFragment();
  const list=[...cts].sort((a,b)=>(b.fav|0)-(a.fav|0)||norm(a.name).localeCompare(norm(b.name)));
  [{k:'room',t:'Sala '+room(),s:'Conversa em grupo',c:S.acc}].concat(list.map(c=>({k:c.k,t:c.name,s:'@'+c.nick,c:c.c,ct:c}))).forEach(x=>{
    const d=el('div','ct'),b=el('button','ctb'),tx=el('span','cttx');
    tx.append(el('span','ctt',x.t),el('span','ctsub',x.s));
    b.append(avatar(x.k==='room'?'#':x.t,x.c,''),tx);
    if(unread[x.k])b.append(el('span','bdg',unread[x.k]));
    b.onclick=()=>openChat(x.k);d.append(b);
    if(x.ct){
      const fv=el('button','mini'+(x.ct.fav?' fav':''),x.ct.fav?'★':'☆');fv.type='button';fv.setAttribute('aria-label','Favorito');
      fv.onclick=()=>{x.ct.fav=!x.ct.fav;saveCts();renderCts()};
      const rm=el('button','mini','✕');rm.type='button';rm.setAttribute('aria-label','Remover');
      rm.onclick=()=>{
        if(!rm.dataset.ok){rm.dataset.ok=1;rm.textContent='?';return}
        cts=cts.filter(c=>c.k!==x.k);delete hist[x.k];delete unread[x.k];saveCts();saveHist();badge();
        if(cur===x.k)cur='room';renderCts();
      };
      d.append(fv,rm);
    }
    f.append(d);
  });
  $('#ctList').replaceChildren(f);
  const ps=Object.values(peers).filter(p=>!ctOf(p.k)&&p.k!==key(acc.nick)).slice(0,12),pf=document.createDocumentFragment();
  ps.forEach(p=>{
    const d=el('div','ct'),b=el('button','ctb'),tx=el('span','cttx');
    tx.append(el('span','ctt',p.name),el('span','ctsub','@'+p.nick));
    b.append(avatar(p.name,p.c,''),tx);b.onclick=()=>{addContact(p);openChat(p.k)};
    const ad=el('button','mini','+');ad.type='button';ad.setAttribute('aria-label','Adicionar');ad.onclick=()=>{addContact(p);renderCts()};
    d.append(b,ad);pf.append(d);
  });
  $('#peerList').replaceChildren(pf);$('#peerBox').hidden=!ps.length;
}
$('#btCts').onclick=()=>{renderCts();$('#cErr').textContent='';B.classList.remove('set');B.classList.add('cts')};
$('#cBack').onclick=()=>openChat(cur);
$('#btSet').onclick=()=>B.classList.contains('set')?openChat(cur):B.classList.add('set');
$('#setBack').onclick=()=>openChat(cur);
$('#room').addEventListener('change',()=>{if(cur==='room')openChat('room');if(mqWant)mqOpen()});
$('#cQ').onkeydown=e=>{if(e.key==='Enter')$('#cAdd').click()};
$('#cAdd').onclick=async()=>{
  const err=$('#cErr'),btn=$('#cAdd');
  err.textContent='';
  const q=$('#cQ').value.trim().replace(/^@/,'');
  if(!q)return;
  btn.disabled=true;
  try{
    const res=await findProfile(q);
    if(!res.ok){err.textContent=res.msg;return}
    const p=res.profile;
    if(p.k===key(acc.nick)){err.textContent='Esse é o seu próprio perfil.';return}
    if(ctOf(p.k)){err.textContent='Essa pessoa já está nos seus contatos.';return}
    addContact(p);
    $('#cQ').value='';
    renderCts();
    say('#cErr','Contato @'+p.nick+' adicionado.',1);
  }finally{
    btn.disabled=false;
  }
};
addEventListener('pagehide',()=>{clearTimeout(saveT);saveHist()});

/* ---------- início ---------- */
if(!window.crypto||!crypto.subtle)warn('Este site não está em HTTPS. Sem HTTPS não dá para criar contas com segurança.');
applyUI();setMode('in');
{
  const sid=ls.g('rc_s',null),db=loadDb(),a=sid&&db.a.find(x=>x.id===sid);
  if(a)enter(a);
}
