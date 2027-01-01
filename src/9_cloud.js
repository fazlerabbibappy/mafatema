/* ===== SUPABASE SERVER (A.HAKIM style): server login + one row per record + server backups =====
   Data is kept in this browser too (works offline) and synced with Supabase within seconds. */
const SRV_KEY='mfe_srv_v1';
const SRV_DEFAULT={url:'https://wnilzxskhavcbcarfgns.supabase.co',key:'sb_publishable_-t3IP9giKR-RnOUPFK71lw_-IgYJBcX'};
const SYNC_COLLS=COLLS.filter(c=>c!=='users');
const LOCAL_ONLY_SETTINGS=['lang','theme','bnFont','bnFontCustom','bnFontData','bnFontScale','lastBackup'];
let SRV=null,CSTATE='off',CMSG='',APPLYING=false,PUSHING=false,PULLING=false,PT=null,PENDING_RENDER=false,CPOLL=null,LAST_USERS=0;
function srvLoad(){try{SRV=JSON.parse(store.get(SRV_KEY)||'null')}catch(e){SRV=null}if(SRV&&SRV.url&&SRV.url!==SRV_DEFAULT.url)SRV=null; /* moved to a new Supabase project: start fresh there and upload this browser's data */
  SRV=Object.assign({url:SRV_DEFAULT.url,key:SRV_DEFAULT.key,enabled:true,lastSeq:0,hashes:{}},SRV||{});
  if(!SRV.fundsV2){SRV.lastSeq=0;SRV.fundsV1=SRV.fundsV2=true} /* one full re-download so DPS records saved before this update are picked up */}
function srvSave(){store.set(SRV_KEY,JSON.stringify(SRV))}
const SERVER_ON=true; // connected to Supabase project "mafatema" (mafatemaent@gmail.com)
const srvOn=()=>!!(SERVER_ON&&SRV&&SRV.enabled!==false&&SRV.url&&SRV.key);
const srvLive=()=>!!(srvOn()&&SRV.token);
function setCState(s,msg){CSTATE=s;CMSG=msg||'';const el=document.getElementById('cloudChip');if(el)paintChip(el)}
function paintChip(el){const M={off:['☁','Offline mode','badge'],ok:['☁','Synced','badge ok'],sync:['⟳','Saving…','badge warn'],offline:['⚠','Offline — will sync','badge warn'],error:['⚠','Sync error','badge bad'],signin:['⚠','Offline — will sync','badge warn']};const m=M[CSTATE]||M.off;
  el.className=m[2];el.textContent=m[0]+' '+t(m[1]);el.title=(CMSG||'')+(SRV&&SRV.lastSync?' • '+t('Last sync')+': '+new Date(SRV.lastSync).toLocaleString():'')}
function cloudChip(){const el=h('span',{id:'cloudChip',style:{cursor:'pointer',whiteSpace:'nowrap'},onclick:()=>{srvSyncNow().then(()=>toast('☁ '+t('Synced')))}});paintChip(el);return el}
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
const knownColl=c=>c==='meta'||c==='salary'||Array.isArray(DB[c]);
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
  const seen=SRV.seen||(SRV.seen={});let repull=false;
  for(const [c,i,d] of localDocs()){const k=c+'|'+i;const f=fp(d);cur[k]=f;seen[k]=1;if(SRV.hashes[k]!==f)changed.push({c,i,d,k,f})}
  /* only delete on the server what this browser really had and then removed; a record it never had is downloaded again instead */
  const dels=[];for(const k of Object.keys(SRV.hashes)){if(k in cur)continue;const p=k.indexOf('|');const c=k.slice(0,p);if(c==='log'||c==='history'){delete SRV.hashes[k];continue}if(!seen[k]||!knownColl(c)){delete SRV.hashes[k];repull=true;continue}dels.push({c,i:k.slice(p+1),k})}
  if(repull){SRV.lastSeq=0;srvSave();setTimeout(()=>srvPull().catch(()=>{}),300)}
  if(!changed.length&&!dels.length){if(CSTATE==='sync'||CSTATE==='error')setCState('ok');return}
  PUSHING=true;setCState('sync');
  try{let size=0,batch=[];
    const send=async(dl)=>{if(!batch.length&&!(dl&&dl.length))return;
      try{await rpc('doc_save',{p_token:SRV.token,p_docs:batch.map(x=>({c:x.c,i:x.i,d:x.d})),p_dels:(dl||[]).map(x=>({c:x.c,i:x.i,v:2}))},90000)}
      catch(e){if(dl&&dl.length&&String(e.message).includes('no_permission_delete')){toast(t('You do not have permission to delete this')+' — '+t('it stays on the server'),'err');
          if(batch.length)await rpc('doc_save',{p_token:SRV.token,p_docs:batch.map(x=>({c:x.c,i:x.i,d:x.d})),p_dels:[]},90000);dl.forEach(x=>delete SRV.hashes[x.k]);SRV.lastSeq=0;dl=[]}else throw e}
      batch.forEach(x=>SRV.hashes[x.k]=x.f);(dl||[]).forEach(x=>{delete SRV.hashes[x.k];delete seen[x.k]});srvSave();batch=[];size=0};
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
          if(x.x){if(localRec(x.c,x.i)!==undefined&&x.c!=='meta'){applyDoc(x.c,x.i,null,true);changed=true}delete SRV.hashes[k];if(SRV.seen)delete SRV.seen[k];continue}
          const loc=localRec(x.c,x.i);const fr=fp(x.d);
          if(loc!==undefined){const fl=fp(loc);if(fl===fr){SRV.hashes[k]=fr;continue}
            if(SRV.hashes[k]!==fl&&stampOf(loc)>stampOf(x.d)){SRV.hashes[k]=fr;continue}}   // my newer unsent edit wins; it is sent next
          if(!knownColl(x.c))continue; /* a section this version does not know: never remember it, so it is never deleted by mistake */
          applyDoc(x.c,x.i,x.d,false);SRV.hashes[k]=fr;changed=true}}finally{APPLYING=false}rawStore()}
      SRV.lastSeq=Math.max(num(SRV.lastSeq),num(r&&r.max));srvSave();if(!r||!r.more)break}
    if(Date.now()-LAST_USERS>120000)await srvRefreshUsers();
    SRV.lastSync=new Date().toISOString();srvSave();if(!PUSHING&&CSTATE!=='signin')setCState('ok');
    if(changed&&typeof kgMigrate==='function')kgMigrate();
    if(typeof applyDecisions==='function'&&applyDecisions()){changed=true;srvDirty()}
    if(typeof labourMigrate==='function'&&!DB.settings.labourV2){labourMigrate();changed=true;srvDirty()}
    if(typeof userAccessMigrate==='function'&&userAccessMigrate()){changed=true;srvDirty()}
    if(typeof oldCatalogCleanup==='function'){const oc=oldCatalogCleanup();if(oc&&(oc.removed||oc.hidden)){changed=true;srvDirty()}}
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


/* ===== SERVER BACKUPS: list, make now, preview, restore (admin) ===== */
const srvBackups=()=>rpc('app_backups',{p_token:SRV.token});
const srvBackupNow=note=>rpc('app_backup',{p_token:SRV.token,p_note:note||'Manual backup'},90000);
const srvBackupPreview=id=>rpc('app_backup_preview',{p_token:SRV.token,p_run:id});
async function srvRestore(id){await rpc('app_restore',{p_token:SRV.token,p_run:id},120000);
  APPLYING=true;try{for(const c of SYNC_COLLS)DB[c]=[];DB.salary={}}finally{APPLYING=false}
  SRV.hashes={};SRV.lastSeq=0;srvSave();rawStore();await srvPull();renderApp()}
function serverBackupCard(){
  const box=h('div');const card=h('div',{class:'card'},h('h3',null,'🗄 '+t('Server Backups')),h('p',{class:'hint'},t('The server makes a full copy of all data every night (about 2 am) and keeps the last 60 copies. An administrator can restore any copy. A safety copy of the current data is always taken first.')),box);
  if(!srvLive()){box.append(h('p',{class:'mut'},t('Sign in with internet to see server backups.')));return card}
  const draw=async()=>{box.innerHTML='';box.append(h('p',{class:'mut'},'⟳ '+t('Loading…')));let L=[];try{L=await srvBackups()}catch(e){box.innerHTML='';box.append(h('p',{class:'neg'},srvMsg(e)));return}box.innerHTML='';
    box.append(h('div',{class:'pa',style:{marginBottom:'8px'}},btn('➕ '+t('Make a backup now'),async()=>{const n='Manual backup by '+ME.username;try{await srvPush();await srvBackupNow(n||'Manual backup');logAct('Server backup made: '+(n||'Manual backup'));toast(t('Server backup made'));draw()}catch(e){toast(srvMsg(e),'err')}},'pri'),btn('📗 '+t('Download Excel copy'),()=>{try{const fn=downloadExcelBackup();toast(t('Saved')+': '+fn)}catch(e){toast(t('Download is not available here'),'err')}})));
    box.append(tbl([{l:'Time',v:r=>new Date(r.at).toLocaleString()},{l:'By',v:r=>r.by==='system'?t('Automatic (nightly)'):r.by},{l:'Records',k:'docs',t:'num'},{l:'Note',v:r=>t(r.note||'')},
      {l:'Actions',f:r=>h('div',{class:'acts'},btn('👁 '+t('Preview'),()=>backupPreview(r),'sm'),isAdmin()?btn('♻ '+t('Restore'),()=>backupRestore(r,draw),'sm danger'):null)}],L.slice(0,60),{empty:t('No server backups yet')}))};
  draw();return card}
async function backupPreview(r){let p;try{p=await srvBackupPreview(r.id)}catch(e){toast(srvMsg(e),'err');return}
  const keys=[...new Set([...Object.keys(p.backup||{}),...Object.keys(p.now||{})])].filter(k=>!['log','history','trash'].includes(k)).sort();
  modal('👁 '+t('Backup')+' — '+new Date(r.at).toLocaleString(),h('div',null,h('p',{class:'hint'},t('What this backup holds, compared with the data now.')),tbl([{l:'Section',v:k=>t(COLL_L[k]||({meta:'Settings',salary:'Salary Sheets'})[k]||k)},{l:'In backup',v:k=>num((p.backup||{})[k]),t:'num'},{l:'Now',v:k=>num((p.now||{})[k]),t:'num'},{l:'Difference',v:k=>num((p.backup||{})[k])-num((p.now||{})[k]),t:'num'}],keys)),[],{wide:true})}
function backupRestore(r,done){if(!isAdmin())return;const rs=h('textarea',{class:'inp',rows:2,placeholder:t('Why are you restoring?')}),cf=h('input',{class:'inp',autocomplete:'off',placeholder:'restore'});
  const m=modal('♻ '+t('Restore Server Backup'),h('div',null,h('p',null,t('All data on every computer and phone will go back to this backup')+': '+new Date(r.at).toLocaleString()+' ('+dg(r.docs)+' '+t('records')+').'),h('p',{class:'hint'},t('A safety copy of the current data is taken first, so this can be undone by restoring that copy.')),h('label',{class:'fld'},h('span',null,t('Reason')+' *'),rs),h('label',{class:'fld'},h('span',null,t('Type the word restore to confirm')+' *'),cf)),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn('♻ '+t('Restore'),async()=>{if(rs.value.trim().length<3){toast(t('Write the reason'),'err');rs.focus();return}if(cf.value.trim().toLowerCase()!=='restore'){toast(t('Type the word restore to confirm'),'err');cf.focus();return}
      m.close();toast('⟳ '+t('Restoring…'));try{await srvPush();await srvRestore(r.id);logAct('Restored server backup of '+new Date(r.at).toLocaleString()+' — '+t('Reason')+': '+rs.value.trim(),'restore');toast(t('Backup restored'));done&&done()}catch(e){toast(srvMsg(e),'err')}},'danger',{'data-submit':1})])}
