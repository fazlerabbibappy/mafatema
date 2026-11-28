/* ===== SUPABASE SERVER (A.HAKIM style): server login + one row per record + server backups =====
   Data is kept in this browser too (works offline) and synced with Supabase within seconds. */
const SRV_KEY='mfe_srv_v1';
const SRV_DEFAULT={url:'https://wbjjlrghbvzffcpzjmxm.supabase.co',key:'sb_publishable_YgKpfCp2D6n9WVNe3T5zRw_r-cqQNlo'};
const SYNC_COLLS=COLLS.filter(c=>c!=='users');
const LOCAL_ONLY_SETTINGS=['lang','theme','bnFont','bnFontCustom','bnFontData','bnFontScale','lastBackup'];
let SRV=null,CSTATE='off',CMSG='',APPLYING=false,PUSHING=false,PULLING=false,PT=null,PENDING_RENDER=false,CPOLL=null,LAST_USERS=0;
function srvLoad(){try{SRV=JSON.parse(store.get(SRV_KEY)||'null')}catch(e){SRV=null}SRV=Object.assign({url:SRV_DEFAULT.url,key:SRV_DEFAULT.key,enabled:true,lastSeq:0,hashes:{}},SRV||{})}
function srvSave(){store.set(SRV_KEY,JSON.stringify(SRV))}
const srvOn=()=>!!(SRV&&SRV.enabled!==false&&SRV.url&&SRV.key);
const srvLive=()=>!!(srvOn()&&SRV.token);
function setCState(s,msg){CSTATE=s;CMSG=msg||'';const el=document.getElementById('cloudChip');if(el)paintChip(el)}
function paintChip(el){const M={off:['☁','Offline mode','badge'],ok:['☁','Synced','badge ok'],sync:['⟳','Saving…','badge warn'],offline:['⚠','Offline — will sync','badge warn'],error:['⚠','Sync error','badge bad'],signin:['⚠','Offline — will sync','badge warn']};const m=M[CSTATE]||M.off;
  el.className=m[2];el.textContent=m[0]+' '+t(m[1]);el.title=(CMSG||'')+(SRV&&SRV.lastSync?' • '+t('Last sync')+': '+new Date(SRV.lastSync).toLocaleString():'')}
function cloudChip(){const el=h('span',{id:'cloudChip',style:{cursor:'pointer',whiteSpace:'nowrap'},onclick:()=>{if(ME.role==='admin'||can('settings',3))go('settings/cloud');else srvSyncNow()}});paintChip(el);return el}
const SRV_ERR={wrong_password:'Wrong username or password',locked:'Too many wrong passwords — account locked for 5 minutes',off:'This user is disabled',not_signed_in:'Session expired — please sign in again',no_permission_delete:'You do not have permission to delete this',no_permission:'You do not have permission for this',admins_only:'Only an administrator can do this',name_taken:'Username already exists',password_short:'Password must be at least 4 characters',bad_username:'Username: use only English letters, numbers, dot, dash or underscore',need_admin:'At least one active administrator is required',cannot_delete_self:'You cannot delete your own user',username_cannot_change:'Username cannot be changed',name_required:'Name and username are required'};
const srvMsg=e=>{const s=String(e&&e.message||e);const k=Object.keys(SRV_ERR).find(k=>s.includes(k));return k?t(SRV_ERR[k]):s};
async function rpc(fn,args,timeout){
  const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),timeout||30000);let r;
  try{r=await fetch(SRV.url.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:SRV.key,'Content-Type':'application/json'},body:JSON.stringify(args||{}),signal:ac.signal})}
  catch(e){const er=new Error(t('No internet connection'));er.offline=true;throw er}finally{clearTimeout(tm)}
  const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null}catch(e){}
  if(!r.ok){const er=new Error((j&&(j.message||j.hint||j.error))||('HTTP '+r.status));er.status=r.status;if(String(er.message).includes('not_signed_in'))er.session=true;throw er}
  return j}
/* stable fingerprint: same record → same value whatever the key order */
function stable(o){if(o===null||typeof o!=='object')return JSON.stringify(o);if(Array.isArray(o))return'['+o.map(stable).join(',')+']';return'{'+Object.keys(o).sort().filter(k=>o[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(o[k])).join(',')+'}'}
const fp=o=>hash(stable(o));
function settingsDoc(){const s=JSON.parse(JSON.stringify(DB.settings));LOCAL_ONLY_SETTINGS.forEach(k=>delete s[k]);return s}
function localDocs(){const out=[];for(const c of SYNC_COLLS)for(const r of DB[c]||[])if(r&&r.id)out.push([c,String(r.id),r]);out.push(['meta','settings',settingsDoc()]);for(const m in DB.salary||{})out.push(['salary',m,DB.salary[m]]);return out}
function applyDoc(c,i,d,deleted){
  if(c==='meta'){if(deleted)return;const keep={};LOCAL_ONLY_SETTINGS.forEach(k=>{if(DB.settings[k]!==undefined)keep[k]=DB.settings[k]});DB.settings=deepMerge(seed().settings,{...d,...keep});return}
  if(c==='salary'){if(deleted)delete DB.salary[i];else DB.salary[i]=d;return}
  if(!Array.isArray(DB[c]))return;const k=DB[c].findIndex(x=>x&&String(x.id)===i);
  if(deleted){if(k>=0)DB[c].splice(k,1);return}
  if(k>=0)DB[c][k]=d;else if(c==='log'||c==='history'||c==='trash')DB[c].unshift(d);else DB[c].push(d)}
function localRec(c,i){if(c==='meta')return settingsDoc();if(c==='salary')return DB.salary[i];return(DB[c]||[]).find(x=>x&&String(x.id)===i)}
const stampOf=r=>(r&&(r.editedAt||r.updatedAt||r.createdAt||r.t||r.at))||'';
function busyUI(){return !!(document.querySelector('.ov')||/^voucher\//.test(CUR)||(document.activeElement&&document.activeElement.matches&&document.activeElement.matches('input,textarea,select')&&document.activeElement.closest('.page')))}
function rawStore(){store.set(KEY,JSON.stringify(DB))}
function afterRemote(msg){if(!ME)return;const u=byId('users',ME.id);if(u)ME={...ME,...u};if(busyUI()){PENDING_RENDER=true;toast('☁ '+t('New data arrived from another computer. The screen will refresh when you finish this entry.'))}else{renderApp();if(msg)toast('☁ '+msg)}}
addEventListener('hashchange',()=>{if(PENDING_RENDER){PENDING_RENDER=false;setTimeout(()=>{if(!busyUI())renderApp();else PENDING_RENDER=true},50)}});

/* ---------- PUSH: send only the records that changed ---------- */
function srvDirty(){if(APPLYING||!srvLive())return;clearTimeout(PT);PT=setTimeout(()=>srvPush(),2000)}
async function srvPush(){
  if(!srvLive())return;if(PUSHING||PULLING){clearTimeout(PT);PT=setTimeout(()=>srvPush(),1500);return}
  const cur={},changed=[];
  for(const [c,i,d] of localDocs()){const k=c+'|'+i;const f=fp(d);cur[k]=f;if(SRV.hashes[k]!==f)changed.push({c,i,d,k,f})}
  const dels=[];for(const k of Object.keys(SRV.hashes)){if(k in cur)continue;const p=k.indexOf('|');const c=k.slice(0,p);if(c==='log'||c==='history'){delete SRV.hashes[k];continue}dels.push({c,i:k.slice(p+1),k})}
  if(!changed.length&&!dels.length){if(CSTATE==='sync'||CSTATE==='error')setCState('ok');return}
  PUSHING=true;setCState('sync');
  try{let size=0,batch=[];
    const send=async(dl)=>{if(!batch.length&&!(dl&&dl.length))return;
      try{await rpc('doc_save',{p_token:SRV.token,p_docs:batch.map(x=>({c:x.c,i:x.i,d:x.d})),p_dels:(dl||[]).map(x=>({c:x.c,i:x.i}))},90000)}
      catch(e){if(dl&&dl.length&&String(e.message).includes('no_permission_delete')){toast(t('You do not have permission to delete this')+' — '+t('it stays on the server'),'err');
          if(batch.length)await rpc('doc_save',{p_token:SRV.token,p_docs:batch.map(x=>({c:x.c,i:x.i,d:x.d})),p_dels:[]},90000);dl.forEach(x=>delete SRV.hashes[x.k]);SRV.lastSeq=0;dl=[]}else throw e}
      batch.forEach(x=>SRV.hashes[x.k]=x.f);(dl||[]).forEach(x=>delete SRV.hashes[x.k]);srvSave();batch=[];size=0};
    for(const x of changed){batch.push(x);size+=JSON.stringify(x.d).length;if(size>700000||batch.length>=400)await send()}
    await send(dels);
    SRV.lastSync=new Date().toISOString();srvSave();setCState('ok')}
  catch(e){if(e.session)srvSessionLost();else setCState(e.offline?'offline':'error',srvMsg(e))}
  finally{PUSHING=false}}
/* ---------- PULL: everything that changed since last time ---------- */
async function srvPull(){
  if(!srvLive()||PULLING)return false;PULLING=true;let changed=false;
  try{for(let loop=0;loop<300;loop++){
      const r=await rpc('doc_changes',{p_token:SRV.token,p_since:num(SRV.lastSeq),p_limit:3000},90000);const rows=(r&&r.rows)||[];
      if(rows.length){APPLYING=true;try{for(const x of rows){const k=x.c+'|'+x.i;
          if(x.x){if(localRec(x.c,x.i)!==undefined&&x.c!=='meta'){applyDoc(x.c,x.i,null,true);changed=true}delete SRV.hashes[k];continue}
          const loc=localRec(x.c,x.i);const fr=fp(x.d);
          if(loc!==undefined){const fl=fp(loc);if(fl===fr){SRV.hashes[k]=fr;continue}
            if(SRV.hashes[k]!==fl&&stampOf(loc)>stampOf(x.d)){SRV.hashes[k]=fr;continue}}   // my newer unsent edit wins; it is sent next
          applyDoc(x.c,x.i,x.d,false);SRV.hashes[k]=fr;changed=true}}finally{APPLYING=false}rawStore()}
      SRV.lastSeq=Math.max(num(SRV.lastSeq),num(r&&r.max));srvSave();if(!r||!r.more)break}
    if(Date.now()-LAST_USERS>120000)await srvRefreshUsers();
    SRV.lastSync=new Date().toISOString();srvSave();if(!PUSHING&&CSTATE!=='signin')setCState('ok');
    if(changed)afterRemote(t('Updated with changes from another computer'));
    return changed}
  catch(e){if(e.session)srvSessionLost();else setCState(e.offline?'offline':'error',srvMsg(e));return false}
  finally{PULLING=false}}
async function srvSyncNow(){await srvPull();await srvPush()}
async function srvRefreshUsers(){const list=await rpc('app_users_list',{p_token:SRV.token});LAST_USERS=Date.now();mergeServerUsers(list);
  if(ME){const u=byId('users',ME.id);if(!u||u.active===false){toast(t('Your user was removed or disabled.'),'err');logout();return}ME={...ME,...u}}}
function mergeServerUsers(list){if(!Array.isArray(list)||!list.length)return;const old={};(DB.users||[]).forEach(u=>old[u.username]=u);
  APPLYING=true;try{DB.users=list.map(u=>({id:u.username,username:u.username,name:u.name,role:u.role,perms:u.perms||{},active:u.active!==false,mustChange:!!u.mustChange,server:true,pwLocal:(old[u.username]||{}).pwLocal||''}));rawStore()}finally{APPLYING=false}}
function srvSessionLost(){if(SRV){SRV.token=null;srvSave()}setCState('signin',t('Session expired — please sign in again'));if(ME){toast(t('Session expired — please sign in again'),'err');ME=null;try{sessionStorage.removeItem('mfe_user')}catch(e){}clearInterval(CPOLL);location.hash='';renderApp()}}
let RELOGIN=null; // remembered only in memory after an offline sign-in, so the server connects by itself later
async function srvReconnect(){if(!RELOGIN||srvLive()||!ME)return;try{const r=await rpc('app_login',{p_uid:RELOGIN.u,p_pw:RELOGIN.p},20000);if(r&&r.ok){SRV.token=r.token;SRV.user=r.user;srvSave();RELOGIN=null;const first=!num(SRV.lastSeq)&&!Object.keys(SRV.hashes||{}).length;if(first)await srvFirstSync();else await srvSyncNow();setCState('ok')}else if(r&&!r.ok){RELOGIN=null;srvSessionLost()}}catch(e){}}
function srvStartLoop(){clearInterval(CPOLL);CPOLL=setInterval(()=>{if(document.visibilityState!=='visible')return;if(srvLive())srvSyncNow();else srvReconnect()},20000)}
addEventListener('online',()=>{if(srvLive())srvSyncNow();else srvReconnect()});addEventListener('focus',()=>{if(srvLive())srvPull()});

/* ---------- FIRST SYNC ON THIS COMPUTER ---------- */
async function srvFirstSync(){
  const r=await rpc('doc_changes',{p_token:SRV.token,p_since:0,p_limit:50},60000);const serverHasData=((r&&r.rows)||[]).some(x=>x.c!=='log');
  if(!serverHasData){SRV.lastSeq=0;SRV.hashes={};srvSave();await srvPush();await srvPull();logAct('Uploaded this computer’s data to the server (first device)');toast('☁ '+t('This computer’s data was uploaded to the server.'));return}
  const hasLocalWork=['vouchers','payments','expenses','adjustments','transfers','loanPays','sideTxns','commAdj'].some(c=>(DB[c]||[]).length);
  if(hasLocalWork){try{downloadExcelBackup('before loading server data')}catch(e){}toast(t('This computer’s old data was saved to an Excel file before loading the server data.'))}
  APPLYING=true;try{SYNC_COLLS.forEach(c=>DB[c]=[]);DB.salary={}}finally{APPLYING=false}
  SRV.lastSeq=0;SRV.hashes={};srvSave();setCState('sync');await srvPull();rawStore();if(ME){const u=byId('users',ME.id);if(u)ME={...ME,...u}}renderApp()}

/* ---------- LOGIN / LOGOUT ---------- */
async function srvLogin(username,pw){
  srvLoad();if(!srvOn())return{mode:'local'};
  let res;try{res=await rpc('app_login',{p_uid:username,p_pw:pw},20000)}catch(e){if(e.offline)return{mode:'offline'};return{error:srvMsg(e)}}
  if(!res||!res.ok)return{error:t(SRV_ERR[res&&res.error]||'Wrong username or password')};
  const prev=SRV.user&&SRV.user.username;SRV.token=res.token;SRV.user=res.user;srvSave();
  try{mergeServerUsers(await rpc('app_users_list',{p_token:SRV.token}));LAST_USERS=Date.now()}catch(e){mergeServerUsers([res.user])}
  const u=byId('users',res.user.username);if(u){u.pwLocal=pwHash(u.username,pw);rawStore()}
  return{mode:'server',user:u||{...res.user,id:res.user.username},first:!num(SRV.lastSeq)&&!Object.keys(SRV.hashes||{}).length}}
async function srvAfterLogin(first){setCState('sync');try{if(first)await srvFirstSync();else await srvSyncNow()}catch(e){setCState(e.offline?'offline':'error',srvMsg(e))}srvStartLoop();
  if(ME&&ME.mustChange)setTimeout(()=>{if(document.querySelector('.ov'))return;const m=modal('🔑 '+t('Please change your password'),h('p',null,t('You are still using the default password. Anyone who knows it could open your business data. Change it now.')),[btn(t('Later'),()=>m.close(),'ghost'),btn(t('Change My Password'),()=>{m.close();changePw()},'pri',{'data-submit':1})])},900)}
async function srvLogout(){const tk=SRV&&SRV.token;clearInterval(CPOLL);if(tk){try{await srvPush()}catch(e){}try{await rpc('app_logout',{p_token:tk},8000)}catch(e){}}if(SRV){SRV.token=null;srvSave()}setCState('off')}
function srvBoot(){srvLoad();if(!srvOn()){setCState('off');return}if(SRV.token){setCState('sync');srvSyncNow();srvStartLoop()}else setCState(ME?'signin':'off')}
/* server-aware user management */
async function srvUserSave(p){const u=await rpc('app_user_save',{p_token:SRV.token,p});mergeServerUsers(await rpc('app_users_list',{p_token:SRV.token}));LAST_USERS=Date.now();return u}
async function srvUserDelete(id){await rpc('app_user_delete',{p_token:SRV.token,p_id:id});await srvRefreshUsers()}
async function srvChangePw(o,n){await rpc('app_change_pw',{p_token:SRV.token,p_old:o,p_new:n});const u=byId('users',ME.id);if(u){u.pwLocal=pwHash(u.username,n);u.mustChange=false;rawStore()}ME={...ME,mustChange:false}}

/* hook every local save */
{const _s=save;save=function(){_s();srvDirty()}}

/* ---------- SETTINGS → SERVER ---------- */
SET.cloud=box=>{
  srvLoad();const live=srvLive();
  const kp=(l,v,c)=>h('div',{class:'kpi noic '+c},h('small',null,t(l)),h('b',{style:{fontSize:'15px',whiteSpace:'normal'}},v));
  box.append(h('div',{class:'card'},h('h3',null,'☁ '+t('Server (Supabase)')),
    h('p',{class:'hint'},t('Logins and all business data are kept on your private Supabase server (project “ma-fatema”), one row per record, like the A.HAKIM project. Every computer and phone that signs in sees the same data. This computer also keeps a copy, so the software keeps working without internet and uploads later. The server takes a full backup automatically every night at 2 AM (last 60 kept).')),
    h('div',{class:'kpis',style:{gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))'}},
      kp('Status',live?(CSTATE==='ok'?'✅ '+t('Connected & synced'):CSTATE==='offline'?'⚠ '+t('Offline — will sync'):CSTATE==='error'?'⚠ '+(CMSG||t('Sync error')):'⟳ '+t('Connecting…')):srvOn()?'⚠ '+t('Offline — will sync'):'○ '+t('Offline mode'),live?'c1':'c3'),
      kp('Signed in as',(SRV.user&&SRV.user.username)||'—','c4'),kp('Last sync',SRV.lastSync?new Date(SRV.lastSync).toLocaleString():'—','c2'),kp('Records on this computer',dg(Object.keys(SRV.hashes||{}).length),'c4'))));
  if(live){
    const b1=btn('🔄 '+t('Sync now'),async()=>{b1.disabled=true;await srvSyncNow();b1.disabled=false;toast('☁ '+t('Synced'));route()},'pri');
    const b2=btn('💾 '+t('Backup on server now'),async()=>{try{await rpc('app_backup',{p_token:SRV.token,p_note:'Manual backup by '+ME.username},60000);toast('☁ '+t('Server backup saved'));route()}catch(e){toast(srvMsg(e),'err')}});
    const b3=btn('⬇ '+t('Download everything again'),async()=>{if(!await confirmBox(t('Reload all data from the server onto this computer? Unsent changes on this computer are sent first.')))return;await srvPush();APPLYING=true;try{SYNC_COLLS.forEach(c=>DB[c]=[]);DB.salary={}}finally{APPLYING=false}SRV.lastSeq=0;SRV.hashes={};srvSave();await srvPull();rawStore();renderApp();toast('☁ '+t('Done'))});
    box.append(h('div',{class:'card'},h('div',{class:'pa'},b1,b2,b3)));
    const list=h('div');box.append(h('div',{class:'card'},h('h3',null,'🗄 '+t('Server Backups')),list));
    (async()=>{try{const rows=await rpc('app_backups',{p_token:SRV.token});list.innerHTML='';
      list.append(tbl([{l:'Time',v:r=>new Date(r.at).toLocaleString()},{l:'Note',k:'note'},{l:'By',k:'by'},{l:'Records',k:'docs',t:'num'},{l:'Actions',f:r=>ME.role==='admin'?btn('♻ '+t('Restore'),async()=>{if(!await confirmBox(t('Restore this server backup? The data on every computer will go back to this point. A backup of the current server data is taken automatically first, and an Excel copy downloads here.'),t('Restore')))return;try{downloadExcelBackup('before server restore')}catch(e){}try{await srvPush();await rpc('app_restore',{p_token:SRV.token,p_run:r.id},120000);await srvPull();logAct('Restored server backup '+new Date(r.at).toLocaleString());toast('☁ '+t('Server backup restored'));route()}catch(e){toast(srvMsg(e),'err')}},'sm'):''}],rows||[],{foot:false,empty:t('No server backups yet.')}))}catch(e){list.textContent='⚠ '+srvMsg(e)}})();
  }else box.append(h('div',{class:'card'},h('p',null,srvOn()?t('Not connected right now. It connects by itself as soon as the internet is available — nothing to do.'):t('The server is switched off on this computer.'))));
  const url=h('input',{class:'inp',value:SRV.url}),key=h('input',{class:'inp',value:SRV.key}),en=h('input',{type:'checkbox'});en.checked=SRV.enabled!==false;
  box.append(h('details',{class:'card'},h('summary',{style:{cursor:'pointer'}},t('Advanced: Supabase project')),h('div',{class:'fgrid',style:{marginTop:'10px'}},h('label',{class:'fld'},h('span',null,'Project URL'),url),h('label',{class:'fld'},h('span',null,'Publishable key'),key),h('label',{class:'fld chk'},en,h('span',null,t('Use the server on this computer')))),
    h('div',{class:'pa',style:{marginTop:'8px'}},btn(t('Save'),async()=>{const ch=SRV.url!==url.value.trim();SRV.url=url.value.trim();SRV.key=key.value.trim();SRV.enabled=en.checked;if(ch){SRV.lastSeq=0;SRV.hashes={};SRV.token=null}srvSave();toast(t('Saved'));if(ch||!en.checked)logout();else route()},'sm'),btn(t('Reset to default'),()=>{SRV.url=SRV_DEFAULT.url;SRV.key=SRV_DEFAULT.key;srvSave();route()},'sm ghost'))));
};
