
const $=s=>document.querySelector(s);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const RF=['Гражданин','Стажёр адвокатской палаты','Адвокат','Старший адвокат','Вице-президент адвокатской палаты','Президент адвокатской палаты','Министр юстиции','Владелец'];
const TABS=[['send','Отчёт'],['audit','Аудит'],['dir','Список сотрудников'],['cases','Распределение исков'],['duty','График дежурств'],['ap','Обращения'],['memo','Памятки'],['prof','Профиль']];
let db,user,assets,uid,isOwner=false,me=null,profiles={},staff={},apps={},reports=[],memos=[],sel=null,editId=null,tab='send',appsKey='',cfg=null,fkey='',pkey='',exps={},appeals=[],cases=[],duty=null,dkey='',hr=[];
const rank=id=>staff[id]&&staff[id].status==='active'?staff[id].role:0;
const myR=()=>isOwner?7:rank(uid);
const showMsg=t=>{const m=$('#msg');m.textContent=t;m.hidden=!t};
const fmt=t=>t?new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}):'';
const bad=(s,t)=>{s.textContent=t;s.className='er'};
const okk=(s,t)=>{s.textContent=t;s.className='ok'};
const okUrl=u=>typeof u==='string'&&(u.startsWith('/uploads/')||u.startsWith('https://'));
const uid2=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const NEED='Недостаточно прав для этого действия. ';
function link(u,t){const a=el('a','',t);a.href=u;a.target='_blank';a.rel='noopener';return a}

try{if(localStorage.getItem('v')!=='3'){localStorage.clear();localStorage.setItem('v','3')}}catch(e){}
try{const t=localStorage.getItem('th');if(t)document.documentElement.dataset.theme=t;$('#th').value=t||''}catch(e){}
$('#th').onchange=()=>{const v=$('#th').value;if(v)document.documentElement.dataset.theme=v;else delete document.documentElement.dataset.theme;try{localStorage.setItem('th',v)}catch(e){}};
let idle;function bump(){clearTimeout(idle);if(uid)idle=setTimeout(()=>{logout();showMsg('Выход из-за бездействия. Войдите снова.')},30*60000)}
['click','keydown','touchstart'].forEach(e=>addEventListener(e,bump));
async function init(){
 const t=setTimeout(()=>showMsg('Нет ответа от Supabase за 10 секунд. Проверьте интернет и значения в config.js.'),10000);
 try{db=await window.claude?.use('db');user=await window.claude?.use('user');assets=await window.claude?.use('assets')}catch(e){}
 clearTimeout(t);
 if(!db||!user){showMsg(window.__sbErr||'Не удалось подключиться к Supabase. Откройте консоль браузера (F12) и проверьте config.js.');return}
 showMsg('');
 try{isOwner=(await user.isOwner())??false;cuid=await user.id()}catch(e){}
 uid=await user.sid();if(!uid){showMsg(window.__sbNote||'');$('#rg').hidden=false;return}bump();
 const sub=(n,cb)=>db.collection(n).onSnapshot(cb,e=>showMsg('Ошибка чтения «'+n+'»: '+(e.message||e.code)));
 sub('profiles',s=>{profiles={};s.docs.forEach(d=>profiles[d.id]=d.data());me=profiles[uid]||null;gate()});
 sub('staff',s=>{staff={};s.docs.forEach(d=>staff[d.id]=d.data());gate()});
 sub('config',s=>{cfg=null;duty=null;s.docs.forEach(d=>{if(d.id==='form')cfg=d.data();if(d.id==='duty')duty=d.data()});gate()});
 sub('exp',s=>{exps={};s.docs.forEach(d=>exps[d.id]=d.data());drawDir();drawProf()});
 db.collection('audit').orderBy('ts','desc').limit(300).onSnapshot(s=>{hr=s.docs.map(d=>({id:d.id,_c:'audit',...d.data()}));drawAudit()},e=>showMsg('Ошибка чтения кадрового аудита'));
 db.collection('appeals').orderBy('ts','desc').limit(300).onSnapshot(s=>{appeals=s.docs.map(d=>({id:d.id,...d.data()}));gate()},e=>showMsg('Ошибка чтения обращений'));
 db.collection('cases').orderBy('ts','desc').limit(200).onSnapshot(s=>{cases=s.docs.map(d=>({id:d.id,...d.data()}));drawCases()},e=>showMsg('Ошибка чтения дел'));
 db.collection('reports').orderBy('ts','desc').limit(300).onSnapshot(s=>{reports=s.docs.map(d=>({id:d.id,_c:'reports',...d.data()}));drawAudit()},e=>showMsg('Ошибка чтения аудита'));
 db.collection('memos').orderBy('ts','asc').onSnapshot(s=>{memos=s.docs.map(d=>({id:d.id,...d.data()}));drawMemos()},e=>showMsg('Ошибка чтения памяток'));
}
function gate(){
 me=uid?(profiles[uid]||null):null;
 $('#rg').hidden=!!me;$('#app').hidden=!me;if(!me)return;
 if(isOwner&&!gate.bf&&!(staff[uid]&&staff[uid].role===7&&staff[uid].status==='active')){gate.bf=1;db.collection('staff').doc(uid).set({role:7,status:'active',hiredTs:Date.now(),log:[{ts:Date.now(),by:me.name,text:'Владелец'}]}).catch(()=>{})}
 const r=myR();$('#who').textContent=me.name+' · ID '+me.sid+' · '+RF[r]+' · Discord: '+me.discord;
 $('#who2').textContent='Сотрудник: '+me.name+' (ID '+me.sid+')';
 $('#me').hidden=r<4;$('#ph').disabled=!assets;
 const ok=t=>t==='audit'?r>=2:(t==='prof'||t==='dir')?true:r>=1;
 const av=TABS.filter(x=>ok(x[0]));if(!av.some(x=>x[0]===tab))tab=av[0][0];
 const tb=$('#tabs');tb.textContent='';
 const blink=appeals.some(a=>a.assignee===uid&&a.status==='assigned'&&a.ack===false);
 av.forEach(x=>{const b=el('button',(x[0]===tab?'on':'')+(x[0]==='ap'&&blink?' bl':''),x[1]);b.onclick=()=>{tab=x[0];gate()};tb.append(b)});const lo=el('button','sm','Выйти');lo.onclick=logout;tb.append(lo);
 TABS.forEach(x=>$('#s-'+x[0]).hidden=x[0]!==tab);
 drawAudit();drawDir();drawMemos();drawProf();drawCases();drawDuty();drawAppeals();
}
let mode='in';
document.querySelectorAll('#am button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;document.querySelectorAll('#am button').forEach(x=>x.classList.toggle('on',x===b));$('#up').hidden=mode!=='up';$('#in').hidden=mode!=='in';$('#rb').textContent=mode==='in'?'Войти':'Зарегистрироваться'});
let cuid=null;
function logout(){sbLogout()}
$('#rb').onclick=async()=>{const s=$('#rs');s.className='mu';s.textContent='';$('#rb').disabled=true;
 try{if(mode==='in'){const id=$('#li').value.trim(),pw=$('#lp').value;if(!id||!pw)throw new Error('Введите ID и пароль');await sbLogin(id,pw)}
  else{const n=$('#rn').value.trim(),id=$('#rs2').value.trim(),p1=$('#rp').value,p2=$('#rp2').value,d=$('#rd').value.trim();
   if(!n||!id||!p1||!d)throw new Error('Заполните все поля');if(!/^\d{1,10}$/.test(id))throw new Error('Статический ID: только цифры');
   if(p1.length<8)throw new Error('Пароль не короче 8 символов');if(p1===id)throw new Error('Пароль не должен совпадать с ID');if(p1!==p2)throw new Error('Пароли не совпадают');
   await sbRegister(id,p1,n,d,$('#rc').value.trim())}
  location.reload()}
 catch(e){bad(s,e.message||'Ошибка');if(e.diag)showMsg(e.diag)}
 $('#rb').disabled=false};
$('#go').onclick=async()=>{
 const st=$('#st'),res=$('#res').value.trim(),f=$('#ph').files[0];st.className='mu';
 if(!res||!f){bad(st,'Опишите результат и добавьте фото');return}
 if(f.size>8*1024*1024){bad(st,'Фото больше 8 МБ');return}
 $('#go').disabled=true;st.textContent='Отправляю…';
 try{const up=await assets.upload(f);
  await db.collection('reports').doc(uid2('r')).set({employee:me.name,sid:me.sid,type:$('#typ').value,result:res,photo:up.url,ts:Date.now(),by:uid});
  $('#res').value='';$('#ph').value='';okk(st,'Записано в аудит ✓')}
 catch(e){bad(st,'Не удалось записать: '+(e.message||e.code||''))}
 $('#go').disabled=false};

function drawReports(){
 const box=$('#rl');box.textContent='';if(myR()<1)return;
 const ft=$('#rt').value,q=$('#rq').value.trim().toLowerCase(),isR=r=>r.type==='ИК-7'||r.type==='Вызов в КПС/КПЗ';
 const l=reports.filter(r=>isR(r)&&(!ft||r.type===ft)&&(!q||String(r.employee||'').toLowerCase().includes(q)||String(r.sid||'')===q));
 const t=el('div','mu','Отчётов: '+l.length);t.style.margin='4px 2px 8px';box.append(t);
 l.forEach(r=>{const c=el('div','cd'),h=el('div','row');h.append(el('b','',(r.employee||'—')+(r.sid?' · ID '+r.sid:'')),el('span','bd',r.type||''));
  const d=el('span','mu',fmt(r.ts));d.style.marginLeft='auto';h.append(d);c.append(h,el('div','pw',r.result||''));
  if(okUrl(r.photo)){const a=el('a');a.href=r.photo;a.target='_blank';a.rel='noopener';const i=el('img','th');i.src=r.photo;i.alt='Фото к отчёту';i.loading='lazy';a.append(i);c.append(a)}
  if(myR()>=4)c.append(delBtn(()=>db.collection(r._c||'reports').doc(r.id).delete()));
  box.append(c)})}
$('#rt').onchange=drawReports;$('#rq').oninput=drawReports;
function drawAudit(){drawReports();
 const box=$('#al');box.textContent='';if(myR()<2)return;
 const ft=$('#ft').value,q=$('#fs').value.trim().toLowerCase();
 const all=reports.concat(hr).sort((a,b)=>b.ts-a.ts),list=all.filter(r=>(!ft||r.type===ft)&&(!q||String(r.employee||'').toLowerCase().includes(q)||String(r.sid||'')===q));
 $('#cnt').textContent='Записей: '+list.length+(list.length!==all.length?' из '+all.length:'');
 if(!list.length)box.append(el('div','mu','Пока пусто.'));
 list.forEach(r=>{const c=el('div','cd'),h=el('div','row');
  h.append(el('b','',(r.employee||'—')+(r.sid?' · ID '+r.sid:'')),el('span','bd',r.type||''));
  const d=el('span','mu',fmt(r.ts));d.style.marginLeft='auto';h.append(d);c.append(h,el('div','pw',r.result||''));
  if(okUrl(r.photo)){const a=el('a');a.href=r.photo;a.target='_blank';a.rel='noopener';const i=el('img','th');i.src=r.photo;i.alt='Фото к отчёту';i.loading='lazy';a.append(i);c.append(a)}
  if(myR()>=4&&r.type!=='Кадровое')c.append(delBtn(()=>db.collection(r._c||'reports').doc(r.id).delete()));
  box.append(c)})}
$('#ft').onchange=drawAudit;$('#fs').oninput=drawAudit;
function delBtn(fn){const b=el('button','sm','Удалить');b.style.marginTop='8px';let arm=false;
 b.onclick=async()=>{if(!arm){arm=true;b.textContent='Точно удалить?';setTimeout(()=>{arm=false;b.textContent='Удалить'},3000);return}
  try{await fn()}catch(e){showMsg('Не удалось удалить: '+(e.message||''))}};return b}

function drawProf(){
 if(!me)return;const k=JSON.stringify([me.avatar,me.bio,exps[uid]&&exps[uid].text]);if(k===pkey)return;pkey=k;
 $('#pex').textContent=(exps[uid]&&exps[uid].text)||me.exp||'—';$('#pbi').value=me.bio||'';const i=$('#pav');if(okUrl(me.avatar)){i.src=me.avatar;i.hidden=false}else i.hidden=true;$('#pf').disabled=!assets}
$('#pb').onclick=async()=>{const s=$('#ps'),f=$('#pf').files[0];
 if(f&&(!assets||f.size>5*1024*1024)){bad(s,assets?'Картинка больше 5 МБ':'Загрузка файлов вам недоступна');return}
 $('#pb').disabled=true;s.className='mu';s.textContent='Сохраняю…';
 try{const av=f?(await assets.upload(f)).url:(me.avatar||'');
  await db.collection('profiles').doc(uid).set({...me,avatar:av,bio:$('#pbi').value.trim()});$('#pf').value='';okk(s,'Профиль сохранён ✓')}
 catch(e){bad(s,'Не удалось: '+NEED+(e.message||''))}
 $('#pb').disabled=false};

function audit(type,text){return db.collection(type==='Кадровое'?'audit':'reports').doc(uid2('r')).set({employee:me.name,sid:uid,type,result:text,photo:'',ts:Date.now(),by:uid}).catch(()=>{})}
const cl=o=>{const r={...o};delete r.id;return r};
async function setStaff(t,patch,text){
 const cur=staff[t]||{};
 try{await db.collection('staff').doc(t).set({...cur,...patch,log:[...(cur.log||[]),{ts:Date.now(),by:me.name,text}]});showMsg('');audit('Кадровое',me.name+' ('+RF[myR()]+') → '+((profiles[t]||{}).name||t)+' (ID '+t+'): '+text)}
 catch(e){showMsg(NEED+(e.message||''))}}
function drawDir(){
 $('#hr').hidden=myR()<4;
 const box=$('#dl');box.textContent='';
 const q=$('#dq').value.trim().toLowerCase();
 const l=Object.entries(profiles).filter(([id,p])=>rank(id)>=1&&(!q||String(p.sid)===q||String(p.name||'').toLowerCase().includes(q)||String(p.discord||'').toLowerCase().includes(q))).sort((a,b)=>rank(b[0])-rank(a[0])).slice(0,50);
 if(!l.length)box.append(el('div','mu','Никого не найдено.'));
 l.forEach(([id,p])=>{const c=el('div','cd hv row');if(okUrl(p.avatar)){const i=el('img','av');i.src=p.avatar;i.alt='';c.append(i)}const d=el('div');d.style.flex='1';d.append(el('b','',p.name),el('div','',' ID '+p.sid+' · Discord: '+p.discord));c.append(d,el('span','bd',RF[rank(id)]));c.onclick=()=>{sel=id;drawDir()};box.append(c)});
 drawDetail()}
$('#hb').onclick=async()=>{const s=$('#hs'),id=$('#hid').value.trim(),p=profiles[id];s.className='mu';
 if(!p){bad(s,'Такой ID не зарегистрирован');return}if(rank(id)>=1||id===uid){bad(s,'Уже в палате');return}
 await setStaff(id,{role:1,status:'active',hiredTs:Date.now()},'Принят на работу стажёром');$('#hid').value='';okk(s,p.name+' принят(а) стажёром ✓')};
$('#dq').oninput=()=>{sel=null;drawDir()};
function drawDetail(){
 const box=$('#dd');box.textContent='';const t=sel,p=profiles[t];if(!p)return;
 const mr=myR(),s=staff[t],cm=mr>=4&&mr>rank(t)&&t!==uid,c=el('div','cd');
 if(okUrl(p.avatar)){const i=el('img','av lg');i.src=p.avatar;i.alt='Аватар';c.append(i)}
 c.append(el('b','',p.name+' · ID '+p.sid),el('div','mu','Discord: '+p.discord+' · '+RF[rank(t)]));
 const ex=(exps[t]&&exps[t].text)||p.exp||'',ce=mr>=4&&t!==uid&&mr>=rank(t);
 if(ce){c.append(el('label','','Опыт в адвокатуре (ставит старший состав)'));const te=el('textarea');te.value=ex;c.append(te);const bs=el('button','sm','Сохранить опыт');bs.style.marginTop='8px';bs.onclick=()=>db.collection('exp').doc(t).set({text:te.value.trim(),by:me.name,ts:Date.now()}).then(()=>{showMsg('');audit('Кадровое',me.name+' ('+RF[myR()]+') → '+p.name+' (ID '+t+'): изменил опыт в адвокатуре')}).catch(e=>showMsg('Не удалось сохранить опыт: '+(e.message||'')));c.append(bs)}
 else if(ex)c.append(el('label','','Опыт в адвокатуре'),el('div','pw',ex));
 if(p.bio)c.append(el('label','','Краткая сводка'),el('div','pw',p.bio));
 if(s&&(mr>=4||t===uid)){
  c.append(el('label','','Личное дело'));const ta=el('textarea');ta.value=s.notes||'';ta.readOnly=!cm;c.append(ta);
  if(cm){const b=el('button','sm','Сохранить дело');b.style.marginTop='8px';b.onclick=()=>setStaff(t,{notes:ta.value},'Личное дело изменено');c.append(b)}
  if(s.hiredTs)c.append(el('div','mu','Принят: '+fmt(s.hiredTs)));
  c.append(el('label','','История'));(s.log||[]).slice().reverse().forEach(x=>c.append(el('div','mu',fmt(x.ts)+' · '+x.by+': '+x.text)))}
 if(cm){const r=el('div','row'),lim=mr>=6?6:mr-1,k=rank(t),add=(txt,fn,cls)=>{const b=el('button','sm '+(cls||''),txt);b.onclick=fn;r.append(b)};r.style.marginTop='12px';
  if(k===0)add('Принять в палату стажёром',()=>setStaff(t,{role:1,status:'active',hiredTs:Date.now()},'Принят на работу стажёром'),'pr');
  else{if(k+1<=lim)add('Повысить до «'+RF[k+1]+'»',()=>setStaff(t,{role:k+1},'Повышен: '+RF[k]+' → '+RF[k+1]),'pr');
   if(k>1)add('Понизить до «'+RF[k-1]+'»',()=>setStaff(t,{role:k-1},'Понижен: '+RF[k]+' → '+RF[k-1]));
   add('Уволить из палаты',()=>setStaff(t,{role:0,status:'fired'},'Уволен ('+RF[k]+')'))}
  c.append(r)}
 box.append(c)}

function drawMemos(){
 const box=$('#ml');box.textContent='';if(myR()<1)return;const ed=myR()>=4;
 if(!memos.length)box.append(el('div','mu',ed?'Памяток пока нет. Добавьте первую выше.':'Памяток пока нет.'));
 memos.forEach(m=>{const d=el('details','cd');d.append(el('summary','',m.title||'Без названия'));const t=el('div','pw',m.text||'');t.style.marginTop='10px';d.append(t);
  (m.files||[]).forEach(f=>{if(!okUrl(f.u))return;const q=el('div');q.style.marginTop='8px';if((f.t||'').startsWith('image/')){const a=link(f.u,'');const i=el('img','th');i.src=f.u;i.alt=f.n||'';a.append(i);q.append(a)}else q.append(link(f.u,'Файл: '+(f.n||'открыть')));d.append(q)});
  if(ed){const r=el('div','row'),e=el('button','sm','Править');r.style.marginTop='10px';
   e.onclick=()=>{editId=m.id;$('#mt').value=m.title||'';$('#mx').value=m.text||'';$('#mc').hidden=false;$('#me').scrollIntoView({behavior:'smooth'})};
   r.append(e,delBtn(()=>db.collection('memos').doc(m.id).delete()));d.append(r)}
  box.append(d)})}
function resetMemo(){editId=null;$('#mt').value='';$('#mx').value='';$('#mc').hidden=true}
$('#mc').onclick=resetMemo;
$('#ms').onclick=async()=>{
 const t=$('#mt').value.trim(),x=$('#mx').value.trim(),st=$('#mst');
 if(!t||!x){bad(st,'Нужны заголовок и текст');return}
 try{const id=editId||uid2('m'),old=memos.find(m=>m.id===id);
  const files=[...((old&&old.files)||[])];for(const f of [...$('#mf').files]){if(!assets)throw new Error('Загрузка файлов недоступна');files.push({u:(await assets.upload(f)).url,n:f.name,t:f.type||''})}
  await db.collection('memos').doc(id).set({title:t,text:x,files,ts:old?old.ts:Date.now()});$('#mf').value='';resetMemo();okk(st,'Сохранено ✓')}
 catch(e){bad(st,'Не удалось сохранить: '+NEED+(e.message||''))}};
function drawCases(){
 $('#cf').hidden=myR()<3;
 const sl=$('#cas'),ops=Object.keys(staff).filter(k=>rank(k)>=1&&profiles[k]).sort((a,b)=>profiles[a].name.localeCompare(profiles[b].name,'ru')),ck=ops.join();
 if(sl.dataset.k!==ck){const cur=sl.value;sl.dataset.k=ck;sl.textContent='';const o0=el('option','','Не закреплено');o0.value='';sl.append(o0);ops.forEach(k=>{const o=el('option','',profiles[k].name+' (ID '+k+')');o.value=k;sl.append(o)});sl.value=cur&&ops.includes(cur)?cur:''}const box=$('#cll');box.textContent='';if(myR()<1)return;
 if(!cases.length)box.append(el('div','mu','Дел пока нет.'));
 cases.forEach(x=>{const c=el('div','cd'),h=el('div','row');h.append(el('span','bd',x.type||''),el('span','mu',(x.by||'')+' · '+fmt(x.ts)));
  c.append(h,el('div','pw',x.desc||''));if(x.assigneeName){const g=el('div','mu','Закреплено за: '+x.assigneeName+(x.assignee?' (ID '+x.assignee+')':''));g.style.marginTop='6px';c.append(g)}if(okUrl(x.link)){const p=el('div');p.append(link(x.link,'Открыть дело'));c.append(p)}
  if(myR()>=4)c.append(delBtn(()=>db.collection('cases').doc(x.id).delete()));box.append(c)})}
$('#cb').onclick=async()=>{const s=$('#cs'),d=$('#cdsc').value.trim(),l=$('#cl').value.trim();
 if(!d){bad(s,'Опишите дело');return}if(l&&!l.startsWith('https://')){bad(s,'Ссылка должна начинаться с https://');return}
 try{await db.collection('cases').doc(uid2('c')).set({type:$('#ct').value,desc:d,link:l,assignee:$('#cas').value,assigneeName:($('#cas').value&&profiles[$('#cas').value]?profiles[$('#cas').value].name:''),by:me.name,sid:uid,ts:Date.now()});$('#cdsc').value='';$('#cl').value='';okk(s,'Добавлено ✓')}catch(e){bad(s,'Не удалось: '+(e.message||''))}};
function drawDuty(){
 $('#dt').textContent=(duty&&duty.text)||'График пока не заполнен.';$('#de').hidden=myR()<4;
 const k=duty?duty.ts:0;if(k!==dkey){dkey=k;$('#dx').value=(duty&&duty.text)||''}}
$('#dsv').onclick=async()=>{const s=$('#dss');try{await db.collection('config').doc('duty').set({text:$('#dx').value,by:me.name,ts:Date.now()});okk(s,'График сохранён ✓')}catch(e){bad(s,'Не удалось: '+NEED+(e.message||''))}};
function drawAppeals(){
 const box=$('#apq');box.textContent='';if(myR()<1)return;
 if(tab==='ap')appeals.filter(a=>a.assignee===uid&&a.status==='assigned'&&a.ack===false).forEach(a=>db.collection('appeals').doc(a.id).set({...cl(a),ack:true}).catch(()=>{}));
 if(!appeals.length)box.append(el('div','mu','Обращений пока нет.'));
 appeals.forEach(a=>{const c=el('div','cd'),h=el('div','row');
  h.append(el('b','',a.byName||'—'),el('span','bd',a.status==='done'?'Выполнено':a.assignee?'Закреплено: '+a.assigneeName:'Новое'));
  const d=el('span','mu',fmt(a.ts));d.style.marginLeft='auto';h.append(d);c.append(h,el('div','pw',a.text||''));
  if(okUrl(a.file)){const p=el('div');p.append(link(a.file,'Файл: '+(a.fn||'открыть')));c.append(p)}
  if(myR()>=4&&a.status!=='done'){const r=el('div','row'),sl=el('select');r.style.marginTop='8px';sl.style.flex='1';
   Object.keys(staff).filter(k=>rank(k)>=1&&profiles[k]).forEach(k=>{const o=el('option','',profiles[k].name+' (ID '+k+')');o.value=k;sl.append(o)});
   const b=el('button','sm pr','Закрепить');b.onclick=async()=>{const k=sl.value;if(!k)return;const nm=profiles[k].name;
    try{await db.collection('appeals').doc(a.id).set({...cl(a),assignee:k,assigneeName:nm,status:'assigned',ack:false});audit('Обращение',me.name+' ('+RF[myR()]+') закрепил обращение за '+nm+' (ID '+k+'): '+(a.text||'').slice(0,100))}catch(e){showMsg('Не удалось закрепить: '+(e.message||''))}};
   r.append(sl,b);c.append(r)}
  if(a.assignee===uid&&a.status==='assigned'){const b=el('button','sm','Отметить выполненным');b.style.marginTop='8px';
   b.onclick=async()=>{try{await db.collection('appeals').doc(a.id).set({...cl(a),status:'done'});audit('Обращение',me.name+' выполнил обращение: '+(a.text||'').slice(0,100))}catch(e){showMsg('Ошибка: '+(e.message||''))}};c.append(b)}
  box.append(c)})}
$('#apb').onclick=async()=>{const s=$('#aps'),x=$('#apx').value.trim(),f=$('#apf').files[0];
 if(!x){bad(s,'Опишите обращение');return}if(f&&(!assets||f.size>15*1024*1024)){bad(s,assets?'Файл больше 15 МБ':'Загрузка файлов недоступна');return}
 $('#apb').disabled=true;s.className='mu';s.textContent='Сохраняю…';
 try{const u=f?(await assets.upload(f)).url:'';
  await db.collection('appeals').doc(uid2('a')).set({text:x,file:u,fn:f?f.name:'',by:uid,byName:me.name,ts:Date.now(),assignee:'',assigneeName:'',status:'new',ack:true});
  await audit('Обращение',me.name+' зарегистрировал обращение: '+x.slice(0,120));$('#apx').value='';$('#apf').value='';okk(s,'Обращение зарегистрировано ✓')}
 catch(e){bad(s,'Не удалось: '+(e.message||''))}
 $('#apb').disabled=false};
init();
