(()=>{
const C=window.CFG||{};
const bad=!window.supabase?'Не загрузилась библиотека Supabase: проверьте интернет и отключите блокировщик рекламы для этого сайта.':(!C.url||!C.key||/ВАШ/.test(C.url+C.key))?'В config.js не заполнены адрес проекта и ключ publishable.':'';
const dead=m=>{window.__sbErr=m;window.claude={use:async()=>null};window.sbLogin=async()=>{throw new Error(m)};window.sbRegister=window.sbLogin;window.sbLogout=()=>location.reload()};
if(bad){dead(bad);return}
let sb;try{sb=supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true}})}catch(e){dead('Ошибка настройки Supabase: '+e.message);return}
const em=s=>s+'@'+(C.domain||'gmail.com');
const msg=e=>{const m=(e&&e.message)||'Ошибка';return /row-level security|permission denied/i.test(m)?'Недостаточно прав':m};
const fail=e=>{throw new Error(msg(e))};
let me=null;const cache={},kicks=new Set();
const fetchC=c=>{const n=Date.now();if(cache[c]&&n-cache[c].t<1500)return cache[c].p;
 const p=sb.from('docs').select('id,data').eq('col',c).then(r=>{if(r.error)fail(r.error);return r.data});cache[c]={t:n,p};return p};
const kick=()=>setTimeout(()=>kicks.forEach(f=>f()),80);
class D{constructor(c,i){this.c=c;this.i=i}
 async get(){const x=(await fetchC(this.c)).find(d=>d.id===this.i);return{id:this.i,exists:!!x,data:()=>x&&x.data}}
 async set(d){delete cache[this.c];const r=await sb.from('docs').upsert({col:this.c,id:this.i,data:d},{onConflict:'col,id'});if(r.error)fail(r.error);kick()}
 async delete(){delete cache[this.c];const r=await sb.from('docs').delete().eq('col',this.c).eq('id',this.i);if(r.error)fail(r.error);kick()}}
class Q{constructor(c,f=[],o=null,l=0){this.c=c;this.f=f;this.o=o;this.l=l}
 where(a,op,v){return new Q(this.c,[...this.f,[a,op,v]],this.o,this.l)}
 orderBy(f,d='asc'){return new Q(this.c,this.f,[f,d],this.l)}
 limit(n){return new Q(this.c,this.f,this.o,n)}
 doc(id){return new D(this.c,id)}
 async get(){let docs=(await fetchC(this.c)).map(x=>({id:x.id,data:()=>x.data}));
  for(const[a,op,v]of this.f)if(op==='==')docs=docs.filter(d=>d.data()[a]===v);
  if(this.o){const[f,dir]=this.o;docs.sort((x,y)=>{const a=x.data()[f],b=y.data()[f];return(a>b?1:a<b?-1:0)*(dir==='desc'?-1:1)})}
  if(this.l)docs=docs.slice(0,this.l);return{docs,empty:!docs.length}}
 onSnapshot(cb,er){let last='',t,stop=false;
  const tick=async()=>{clearTimeout(t);if(stop)return;try{const s=await this.get(),k=JSON.stringify(s.docs.map(d=>[d.id,d.data()]));if(k!==last){last=k;cb(s)}}catch(e){if(er&&last!=='E'){last='E';er(e)}}if(!stop)t=setTimeout(tick,6000)};
  kicks.add(tick);tick();return()=>{stop=true;kicks.delete(tick)}}}
const dbo={collection:c=>new Q(c)};
const user={id:async()=>me&&me.sid,sid:async()=>me&&me.sid,isOwner:async()=>!!(me&&me.owner),canEdit:async()=>true};
const MIME={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',pdf:'application/pdf',txt:'text/plain',zip:'application/zip',doc:'application/msword',xls:'application/vnd.ms-excel',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
const assets={upload:async f=>{const ext=(f.name.split('.').pop()||'').toLowerCase();if(!MIME[ext])throw new Error('Этот тип файла не разрешён');
 const p=crypto.randomUUID().replace(/-/g,'')+'.'+ext;
 const r=await sb.storage.from('files').upload(p,f,{contentType:MIME[ext],upsert:false});if(r.error)fail(r.error);
 return{url:sb.storage.from('files').getPublicUrl(p).data.publicUrl}}};
const diag=async(s)=>{const o=[];const t=async(n,f)=>{try{o.push(n+': '+await f())}catch(e){o.push(n+': сбой '+(e.message||e))}};
 await t('Вход в Supabase',async()=>s?'есть ('+s.user.email+')':'нет');
 if(s)await t('Таблица accounts',async()=>{const a=await sb.from('accounts').select('sid').eq('uid',s.user.id);return a.error?'ОШИБКА '+a.error.message:'строк: '+(a.data||[]).length});
 await t('Функция register_profile',async()=>{const p=await sb.rpc('register_profile',{p_sid:'x',p_name:'',p_discord:'',p_code:''});return p.error?p.error.message:'ответ получен'});
 await t('Таблица docs',async()=>{const d=await sb.from('docs').select('id').limit(1);return d.error?'ОШИБКА '+d.error.message:'доступна'});
 return o.join('\n')};
window.sbLogin=async(sid,pw)=>{const r=await sb.auth.signInWithPassword({email:em(sid),password:pw});
 if(r.error)throw new Error(/invalid login|credentials/i.test(r.error.message)?'Неверный ID или пароль':/not confirmed/i.test(r.error.message)?'Почта не подтверждена: отключите Confirm email в Supabase (см. README)':r.error.message)};
window.sbRegister=async(sid,pw,name,discord,code)=>{
 const r=await sb.auth.signUp({email:em(sid),password:pw});
 if(r.error){
  if(!/regist|already/i.test(r.error.message))throw new Error(r.error.message);
  const l=await sb.auth.signInWithPassword({email:em(sid),password:pw});
  if(l.error)throw new Error('Такой ID уже зарегистрирован');
  const a=await sb.from('accounts').select('sid').eq('uid',l.data.user.id).maybeSingle();
  if(a.data)throw new Error('Такой ID уже зарегистрирован. Нажмите «Вход».');
 }else if(!r.data.session)throw new Error('В Supabase включено подтверждение почты: отключите его (см. README)');
 const p=await sb.rpc('register_profile',{p_sid:sid,p_name:name,p_discord:discord,p_code:code||''});
 if(p.error){const e=new Error((/could not find|schema cache/i.test(p.error.message)?'В базе не выполнен supabase.sql (нет функции register_profile). Выполните его в SQL Editor.':msg(p.error))+' [код: '+(p.error.code||'-')+']');
  try{e.diag='Диагностика регистрации:\n'+p.error.message+'\n'+await diag((await sb.auth.getSession()).data.session)}catch(x){}throw e}};
window.sbLogout=()=>sb.auth.signOut().finally(()=>location.reload());
window.claude={use:async n=>{
 if(n==='db'){me=null;const s=(await sb.auth.getSession()).data.session;
  if(s){const a=await sb.from('accounts').select('sid').eq('uid',s.user.id).maybeSingle();
   if(a.data){const o=await sb.rpc('am_owner');me={sid:a.data.sid,owner:o.data===true};
    sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},()=>{for(const k in cache)delete cache[k];kick()}).subscribe()}
   else{let dg='';try{dg=await diag(s)}catch(x){}window.__sbNote='Учётная запись создана не до конца: профиль не записался. Откройте «Регистрация» и введите ФИО, тот же статик и пароль, Discord ещё раз. Если ошибка повторится, выполните supabase.sql в SQL Editor.\n\nДиагностика (пришлите её разработчику):\n'+dg;await sb.auth.signOut()}}
  return dbo}
 return n==='user'?user:n==='assets'?assets:null}};
})();
