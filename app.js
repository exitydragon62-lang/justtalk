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
const toEnd=()=>{log.scrollTop=log.scrollHeight};
const say=(id,t,ok)=>{const e=$(id);e.className=ok?'okm':'no';e.textContent=t};
const chip=(id,on)=>{$(id).classList.toggle('on',on);cnt()};
const warn=t=>{const b=$('#rcErr');b.hidden=false;b.textContent=t};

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
function openMenu(x,row){
  const sh=$('#sheet');sh.replaceChildren(el('div','pv',(x.me?'Você':x.m.n)+': '+x.m.t.slice(0,90)));
  const add=(t,fn,c)=>{const b=el('button',c||'',t);b.onclick=()=>{$('#menu').hidden=true;fn()};sh.append(b)};
  add('Responder',()=>setReply(x));
  add('Copiar texto',()=>navigator.clipboard?.writeText(x.m.t).catch(()=>{}));
  if(!x.me)add('Mencionar @'+x.m.f,()=>ins('@'+x.m.f+' '));
  add('Apagar para mim',()=>{hist[cur]=(hist[cur]||[]).filter(y=>y!==x);saveHist();redraw()},'dng');
  add('Cancelar',()=>{});
  $('#menu').hidden=false;
}
$('#menu').onclick=e=>{if(e.target.id==='menu')e.currentTarget.hidden=true};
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
$('#btEmo').onclick=()=>{$('#emo').hidden=!$('#emo').hidden};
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
if(!('serial' in navigator)){const b=$('#btRf');b.disabled=true;b.textContent='Rádio indisponível neste navegador (use Chrome ou Edge)'}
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
  $('#txt').value='';$('#sug').hidden=true;$('#emo').hidden=true;clearReply();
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
const n
