/* ===== CLOUD SYNC (Supabase) — offline-first, data also kept in this browser ===== */
const CLOUD_KEY='mfe_cloud_v1';
const CLOUD_DEFAULT={url:'https://wbjjlrghbvzffcpzjmxm.supabase.co',key:'sb_publishable_YgKpfCp2D6n9WVNe3T5zRw_r-cqQNlo'};
let CL=null,CSTATE='off',CMSG='',APPLYING=false,PUSHING=false,PT=null,PENDING_RENDER=false;
function clLoad(){try{CL=JSON.parse(store.get(CLOUD_KEY)||'null')}catch(e){CL=null}CL=Object.assign({url:CLOUD_DEFAULT.url,key:CLOUD_DEFAULT.key,version:0},CL||{})}
function clSave(){store.set(CLOUD_KEY,JSON.stringify(CL))}
const clOn=()=>!!(CL&&CL.refresh&&CL.enabled!==false);
function setCState(s,msg){CSTATE=s;CMSG=msg||'';const el=document.getElementById('cloudChip');if(el)paintChip(el)}
function paintChip(el){const M={off:['☁','Cloud off','badge'],ok:['☁','Synced','badge ok'],sync:['⟳','Saving…','badge warn'],offline:['⚠','Offline — will sync','badge warn'],error:['⚠','Sync error','badge bad'],confirm:['✉','Confirm email','badge warn']};const m=M[CSTATE]||M.off;
  el.className=m[2];el.textContent=m[0]+' '+t(m[1]);el.title=(CMSG||'')+(CL&&CL.lastSync?' • '+t('Last sync')+': '+new Date(CL.lastSync).toLocaleString():'')}
function cloudChip(){const el=h('span',{id:'cloudChip',style:{cursor:'pointer',whiteSpace:'nowrap'},onclick:()=>go('settings/cloud')});paintChip(el);return el}
async function clFetch(path,opt={},auth=true){
  const hdr={apikey:CL.key,'Content-Type':'application/json',...(opt.headers||{})};
  if(auth){await clEnsureToken();hdr.Authorization='Bearer '+CL.access}
  const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),opt.timeout||30000);let r;
  try{r=await fetch(CL.url.replace(/\/$/,'')+path,{method:opt.method||'GET',body:opt.body,headers:hdr,signal:ac.signal})}catch(e){const er=new Error(t('No internet connection'));er.offline=true;throw er}finally{clearTimeout(tm)}
  if(r.status===401&&auth&&!opt._retry){await clRefresh();return clFetch(path,{...opt,_retry:1},auth)}
  if(!r.ok){let m='';try{const j=await r.json();m=j.msg||j.message||j.error_description||j.error||JSON.stringify(j)}catch(e){m=r.statusText}const er=new Error(m||('HTTP '+r.status));er.status=r.status;throw er}
  const tx=await r.text();return tx?JSON.parse(tx):null}
function clSetSession(j,email){CL.access=j.access_token;CL.refresh=j.refresh_token;CL.exp=Date.now()+(num(j.expires_in)||3600)*1000;CL.uid=(j.user&&j.user.id)||CL.uid;CL.email=email||(j.user&&j.user.email)||CL.email;CL.enabled=true;clSave()}
async function clRefresh(){if(!CL.refresh)throw new Error(t('Not signed in to cloud'));try{const j=await clFetch('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:CL.refresh})},false);clSetSession(j,CL.email)}catch(e){if(e.status===400||e.status===401){CL.access=CL.refresh=null;clSave();setCState('error',t('Cloud sign-in expired — please sign in again'))}throw e}}
async function clEnsureToken(){if(!CL.access||Date.now()>num(CL.exp)-60000)await clRefresh()}
async function clSignIn(email,pw){const j=await clFetch('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password:pw})},false);if(CL.uid&&j.user&&j.user.id!==CL.uid)CL.version=0;clSetSession(j,email);logAct('Cloud sign-in: '+email)}
async function clSignUp(email,pw){const j=await clFetch('/auth/v1/signup',{method:'POST',body:JSON.stringify({email,password:pw})},false);if(j&&j.access_token){clSetSession(j,email);return'signed'}CL.email=email;clSave();return'confirm'}
async function clSignOut(){try{if(CL.access)await clFetch('/auth/v1/logout',{method:'POST'},true)}catch(e){}CL.access=CL.refresh=null;CL.enabled=false;clSave();setCState('off');logAct('Cloud sign-out')}
const clStrip=d=>{const o={...d,settings:{...d.settings}};delete o.settings.bnFontData;return o};
async function clRemoteMeta(){const r=await clFetch('/rest/v1/shop_data?select=version,updated_at,updated_by');return r&&r[0]||null}
async function clRemoteData(){const r=await clFetch('/rest/v1/shop_data?select=data,version,updated_at,updated_by');return r&&r[0]||null}

/* merge two copies record-by-record (newest edit wins, deletions respected) */
const stampOf=r=>(r&&(r.editedAt||r.updatedAt||r.createdAt))||'';
function mergeDB(a,b){
  const out=JSON.parse(JSON.stringify(b));const tomb=new Set();
  for(const x of[...(a.trash||[]),...(b.trash||[])])if(x&&x.rec&&x.rec.id&&x.coll!=='bulk')tomb.add(x.coll+':'+x.rec.id);
  for(const c of COLLS){const A=a[c]||[],B=b[c]||[];
    if(c==='log'||c==='history'||c==='trash'){const m=new Map();[...B,...A].forEach(r=>m.set(r.id,r));out[c]=[...m.values()].sort((x,y)=>String(y.t||y.at||'').localeCompare(String(x.t||x.at||'')));continue}
    const m=new Map();B.forEach(r=>m.set(r.id,r));
    for(const r of A){const o=m.get(r.id);if(!o||stampOf(r)>stampOf(o))m.set(r.id,r)}
    const iA=new Set(A.map(r=>r.id)),iB=new Set(B.map(r=>r.id));out[c]=[...m.values()].filter(r=>!(tomb.has(c+':'+r.id)&&!(iA.has(r.id)&&iB.has(r.id))))}
  out.salary={...(b.salary||{}),...(a.salary||{})};
  if(String(a._ts||'')>String(b._ts||''))out.settings=a.settings;
  out._ts=new Date().toISOString();return out}

function cloudDirty(){if(APPLYING||!clOn())return;CL.dirty=true;clSave();clearTimeout(PT);PT=setTimeout(()=>clPush(),2500)}
function busyUI(){return !!(document.querySelector('.ov')||/^voucher\//.test(CUR)||(document.activeElement&&document.activeElement.matches&&document.activeElement.matches('input,textarea,select')&&document.activeElement.closest('.page')))}
function applyRemote(d,why){APPLYING=true;try{const font=DB&&DB.settings&&DB.settings.bnFontData;DB=d;migrate();if(font)DB.settings.bnFontData=font;store.set(KEY,JSON.stringify(DB))}finally{APPLYING=false}
  if(ME){const u=byId('users',ME.id);if(!u||u.active===false){toast(t('Your user was removed or disabled on another computer.'),'err');logout();return}ME=u}
  if(!ME)return;if(busyUI()){PENDING_RENDER=true;toast('☁ '+t('New data arrived from another computer. The screen will refresh when you finish this entry.'))}else{renderApp();if(why)toast('☁ '+why)}}
addEventListener('hashchange',()=>{if(PENDING_RENDER){PENDING_RENDER=false;setTimeout(()=>{if(!busyUI())renderApp();else PENDING_RENDER=true},50)}});
async function clPush(tries=0){
  if(!clOn())return;if(PUSHING){clearTimeout(PT);PT=setTimeout(()=>clPush(),1500);return}
  PUSHING=true;setCState('sync');
  try{const v=await clFetch('/rest/v1/rpc/save_shop_data',{method:'POST',body:JSON.stringify({p_data:clStrip(DB),p_version:num(CL.version),p_by:ME?ME.username:'-'}),timeout:60000});
    if(num(v)===-1){PUSHING=false;if(tries>3)throw new Error(t('Too many changes at the same time — try Sync now'));await clPull(true);return clPush(tries+1)}
    CL.version=num(v);CL.dirty=false;CL.lastSync=new Date().toISOString();clSave();setCState('ok');clDailyBackup().catch(()=>{})}
  catch(e){setCState(e.offline?'offline':'error',e.message)}finally{PUSHING=false}}
async function clPull(force){
  if(!clOn())return false;
  try{const meta=await clRemoteMeta();
    if(!meta){CL.version=0;clSave();if(!PUSHING)await clPush();return false}
    if(!force&&num(meta.version)<=num(CL.version)){if(CL.dirty&&!PUSHING)await clPush();else setCState('ok');return false}
    const r=await clRemoteData();if(!r)return false;
    const merged=CL.dirty?mergeDB(DB,r.data):r.data;CL.version=num(r.version);CL.lastSync=new Date().toISOString();clSave();
    applyRemote(merged,CL.dirty?null:t('Updated with changes from')+' '+(r.updated_by||t('another computer')));
    if(CL.dirty&&!PUSHING)await clPush();else setCState('ok');return true}
  catch(e){setCState(e.offline?'offline':'error',e.message);return false}}
async function clDailyBackup(force,note){if(!clOn())return;const d=today();if(!force&&CL.lastBackupDay===d)return;
  await clFetch('/rest/v1/shop_backups',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({note:note||'Automatic daily backup',version:num(CL.version),data:clStrip(DB)}),timeout:60000});
  CL.lastBackupDay=d;clSave();
  try{const old=await clFetch('/rest/v1/shop_backups?select=id&order=created_at.desc&offset=60');if(old&&old.length)await clFetch('/rest/v1/shop_backups?id=in.('+old.map(x=>x.id).join(',')+')',{method:'DELETE'})}catch(e){}}
/* first connection of this computer */
async function clFirstConnect(){
  const meta=await clRemoteMeta();
  if(!meta){CL.version=0;clSave();await clPush();toast('☁ '+t('This computer’s data was uploaded to the cloud.'));return}
  if(num(CL.version)>0){await clPull(true);return}
  const choice=await new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;m.close();res(v)};
    const m=modal('☁ '+t('Cloud already has data'),h('div',null,h('p',null,t('The cloud already has business data, last saved by')+' '+(meta.updated_by||'-')+' • '+new Date(meta.updated_at).toLocaleString()+'.'),h('p',{class:'hint'},t('Choose what to do with the data on THIS computer. An Excel backup of this computer’s data is downloaded first, to be safe.'))),
      [btn(t('Merge both'),()=>fin('merge')),btn(t('Upload this computer (replace cloud)'),()=>fin('upload'),'danger'),btn('⬇ '+t('Use cloud data (recommended)'),()=>fin('cloud'),'pri',{'data-submit':1})],{onClose:()=>fin(null)})});
  if(!choice){toast(t('Cloud sync paused until you choose.'),'err');return}
  try{downloadExcelBackup('before first cloud sync')}catch(e){}
  const r=await clRemoteData();
  if(choice==='cloud'){CL.version=num(r.version);CL.dirty=false;clSave();applyRemote(r.data,t('Cloud data loaded on this computer'));setCState('ok')}
  else if(choice==='merge'){CL.version=num(r.version);clSave();applyRemote(mergeDB(DB,r.data),t('Data merged'));CL.dirty=true;clSave();await clPush()}
  else{CL.version=num(r.version);clSave();CL.dirty=true;clSave();await clPush();toast('☁ '+t('Cloud replaced with this computer’s data'))}
  logAct('Cloud first connect: '+choice)}
let CPOLL=null;
function clStart(){clLoad();if(!clOn()){setCState(CL&&CL.email&&!CL.refresh?'off':'off');return}
  setCState('sync');clPull().then(()=>{});clearInterval(CPOLL);CPOLL=setInterval(()=>{if(document.visibilityState==='visible')clPull()},30000);
  addEventListener('online',()=>clPull());addEventListener('focus',()=>clPull())}
/* hook into local save */
{const _s=save;save=function(){if(DB&&!APPLYING)DB._ts=new Date().toISOString();_s();cloudDirty()}}

/* ===== SETTINGS → CLOUD ===== */
SET.cloud=box=>{
  clLoad();const on=clOn();
  const st=h('div',{class:'kpis',style:{gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))'}});
  const kp=(l,v,c)=>h('div',{class:'kpi noic '+c},h('small',null,t(l)),h('b',{style:{fontSize:'15px',whiteSpace:'normal'}},v));
  st.append(kp('Status',on?(CSTATE==='ok'?'✅ '+t('Connected & synced'):CSTATE==='offline'?'⚠ '+t('Offline — will sync'):CSTATE==='error'?'⚠ '+(CMSG||t('Sync error')):'⟳ '+t('Connecting…')):'○ '+t('Not connected'),on?'c1':'c3'),kp('Cloud account',CL.email||'—','c4'),kp('Last sync',CL.lastSync?new Date(CL.lastSync).toLocaleString():'—','c2'),kp('Cloud version',dg(num(CL.version)),'c4'));
  box.append(h('div',{class:'card'},h('h3',null,'☁ '+t('Cloud Sync (Supabase)')),h('p',{class:'hint'},t('Keep the same data on every computer and phone. Every change is saved on this computer first and uploaded to your private Supabase database within a few seconds. Without internet the software keeps working and uploads later. A cloud backup copy is also kept automatically every day (last 60 days).')),st));
  if(!on){
    const em=h('input',{class:'inp',type:'email',value:CL.email||'',autocomplete:'username',placeholder:'shop@example.com'}),pw=h('input',{class:'inp',type:'password',autocomplete:'current-password'});
    const L=(l,e)=>h('label',{class:'fld'},h('span',null,t(l)),e);
    const busy=async(b,fn)=>{b.disabled=true;const o=b.textContent;b.textContent='⟳ '+o;try{await fn()}catch(e){toast((e.offline?'⚠ ':'')+e.message,'err')}finally{b.disabled=false;b.textContent=o}};
    const bIn=btn('🔑 '+t('Sign in to cloud'),()=>busy(bIn,async()=>{if(!em.value||!pw.value){toast(t('Enter email and password'),'err');return}await clSignIn(em.value.trim(),pw.value);setCState('sync');await clFirstConnect();clStart();route()}),'pri',{'data-submit':1});
    const bUp=btn('✨ '+t('Create cloud account'),()=>busy(bUp,async()=>{if(!em.value||pw.value.length<6){toast(t('Enter a real email and a password of at least 6 characters'),'err');return}const r=await clSignUp(em.value.trim(),pw.value);if(r==='signed'){setCState('sync');await clFirstConnect();clStart();route()}else{setCState('confirm');modal('✉ '+t('Confirm your email'),h('p',null,t('A confirmation email was sent to')+' '+em.value+'. '+t('Open it, click the link, then come back and press "Sign in to cloud".')),[]);}}));
    box.append(h('div',{class:'card'},h('h3',null,t('Connect this computer')),h('p',{class:'hint'},t('Use ONE cloud account (email + password) for the whole shop. Sign in with the same account on every computer and phone. This is separate from the software users (user1, user2 …).')),
      h('div',{class:'fgrid'},L('Cloud email',em),L('Cloud password',pw)),h('div',{class:'pa',style:{marginTop:'12px'}},bIn,bUp)));
  }else{
    const sync=btn('🔄 '+t('Sync now'),async()=>{sync.disabled=true;await clPull(true);if(CL.dirty)await clPush();sync.disabled=false;toast('☁ '+t('Synced'));route()},'pri');
    const bk=btn('💾 '+t('Backup to cloud now'),async()=>{try{await clDailyBackup(true,'Manual backup by '+ME.username);toast('☁ '+t('Cloud backup saved'));route()}catch(e){toast(e.message,'err')}});
    const out=btn('🚪 '+t('Disconnect this computer'),async()=>{if(await confirmBox(t('Stop syncing on this computer? Data stays here and in the cloud.'))){await clSignOut();route()}},'ghost');
    box.append(h('div',{class:'card'},h('div',{class:'pa'},sync,bk,out)));
    const list=h('div');box.append(h('div',{class:'card'},h('h3',null,'🗄 '+t('Cloud Backups')),list));
    (async()=>{try{const rows=await clFetch('/rest/v1/shop_backups?select=id,created_at,note,version&order=created_at.desc&limit=60');list.innerHTML='';
      list.append(tbl([{l:'Time',v:r=>new Date(r.created_at).toLocaleString()},{l:'Note',k:'note'},{l:'Version',k:'version',t:'num'},{l:'Actions',f:r=>ME.role==='admin'?btn('♻ '+t('Restore'),async()=>{if(!await confirmBox(t('Restore this cloud backup? Current data on all computers will be replaced. An Excel backup of the current data downloads first.'),t('Restore')))return;try{downloadExcelBackup('before cloud restore')}catch(e){}const d=await clFetch('/rest/v1/shop_backups?select=data&id=eq.'+r.id);if(!d||!d[0])return;applyRemote(d[0].data,t('Cloud backup restored'));logAct('Restored cloud backup '+new Date(r.created_at).toLocaleString());CL.dirty=true;clSave();await clPush()},'sm'):''}],rows||[],{foot:false,empty:t('No cloud backups yet.')}))}catch(e){list.textContent='⚠ '+e.message}})();
  }
  const url=h('input',{class:'inp',value:CL.url}),key=h('input',{class:'inp',value:CL.key});
  box.append(h('details',{class:'card'},h('summary',{style:{cursor:'pointer'}},t('Advanced: Supabase project')),h('div',{class:'fgrid',style:{marginTop:'10px'}},h('label',{class:'fld'},h('span',null,'Project URL'),url),h('label',{class:'fld'},h('span',null,'Publishable key'),key)),
    h('div',{class:'pa',style:{marginTop:'8px'}},btn(t('Save'),()=>{CL.url=url.value.trim();CL.key=key.value.trim();CL.version=0;clSave();toast(t('Saved'))},'sm'),btn(t('Reset to default'),()=>{CL.url=CLOUD_DEFAULT.url;CL.key=CLOUD_DEFAULT.key;clSave();route()},'sm ghost'))));
};
