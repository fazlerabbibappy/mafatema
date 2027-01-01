/* ===== YOUR DECISIONS HOLD ON EVERY DEVICE =====
   When a product, category, brand, size, unit or expense head is deleted, the decision is saved and synced.
   Every device then also removes its own copy with the same name, even if that copy has a different record id
   (for example one built by an older version). Copies used in bills are kept and only hidden, so nothing is lost.
   Adding the same name again later, or restoring it from Deleted Data, cancels the decision. */
const DECIDE=new Set(['products','categories','brands','sizes','units','heads']);
const decNorm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
function decideOnDelete(c,old){if(!DECIDE.has(c)||!old||!old.name||APPLYING_DEC)return;const n=decNorm(old.name);
  if((DB[c]||[]).some(r=>r&&r.id!==old.id&&decNorm(r.name)===n))return; /* another item with this name is kept on purpose */
  if((DB.decisions||[]).some(d=>d.coll===c&&d.name===n))return;
  DB.decisions.push({id:uid(),coll:c,name:n,label:old.name,code:old.code||'',at:new Date().toISOString(),by:ME?ME.username:'',reason:DEL_REASON||''})}
function decideUndo(c,rec){if(!DECIDE.has(c)||!rec||!rec.name||!DB.decisions||!DB.decisions.length)return;const n=decNorm(rec.name);
  const before=DB.decisions.length;DB.decisions=DB.decisions.filter(d=>!(d.coll===c&&d.name===n));return DB.decisions.length!==before}
let APPLYING_DEC=false;
function decInUse(c,r){
  if(c==='products'){const id=r.id;return DB.vouchers.some(v=>(v.items||[]).some(i=>i.pid===id))||DB.adjustments.some(a=>a.pid===id||(a.items||[]).some(i=>i.pid===id))||(DB.transfers||[]).some(x=>(x.items||[]).some(i=>i.pid===id))||!!num(r.openingQty)}
  if(c==='categories')return DB.products.some(p=>p.catId===r.id);
  if(c==='brands')return DB.products.some(p=>p.brandId===r.id);
  if(c==='sizes')return DB.products.some(p=>p.sizeId===r.id);
  if(c==='units')return DB.products.some(p=>p.unit===r.id);
  if(c==='heads')return DB.expenses.some(e=>e.headId===r.id)||!!r.sys;
  return true}
/* Activity Log cleared (30-12-2026 11:52, at the owner's request) — entries before the latest clear are dropped on every device; new activity is kept */
const LOG_CLEARED_AT='2026-12-30T05:52:00.000Z';
function logCutoff(){let c=LOG_CLEARED_AT;for(const d of DB.decisions||[])if(d.clearLog&&d.at>c)c=d.at;return c}
function applyLogClear(){const c=logCutoff();const b=(DB.log||[]).length;DB.log=(DB.log||[]).filter(l=>l&&(l.t||'')>c);return b-DB.log.length}
async function clearActivityLog(done){if(!isAdmin()){toast(t('Only admin can do this'),'err');return}
  if(!await deleteBox(t('Clear the whole Activity Log on every device? Your sales, purchases, payments and all other data stay exactly as they are. New activity will still be recorded.')))return;
  upsert('decisions',{id:'logclear',coll:'log',name:'',clearLog:true,at:new Date().toISOString(),by:ME.username,reason:DEL_REASON||''});applyLogClear();save();logAct('Cleared the activity log');toast(t('Activity Log cleared'));done&&done()}
function applyDecisions(){const D=(DB.decisions||[]).filter(d=>!d.clearLog);let n=0;const lg=applyLogClear();if(!D.length){if(lg)save();return 0}APPLYING_DEC=true;
  try{for(const d of D){const L=DB[d.coll];if(!Array.isArray(L))continue;
    const hit=L.filter(r=>r&&decNorm(r.name)===d.name&&!(r.createdAt&&r.createdAt>d.at));
    for(const r of hit){if(decInUse(d.coll,r)){if(d.coll==='products'&&r.active!==false){upsert('products',{...r,active:false});n++}continue}
      try{pushTrash(d.coll,r,recLabel(d.coll,r))}catch(e){}DB[d.coll]=DB[d.coll].filter(x=>x!==r);n++}}}
  finally{APPLYING_DEC=false}
  if(n){save();logAct('Applied your earlier delete decisions on this device: '+n+' item(s)')}return n}

/* ===== EVERY DEVICE RUNS THE LATEST VERSION =====
   The app checks for a newer version when it opens, every few minutes and when you come back to it,
   and reloads by itself (after you finish any entry you are typing). */
let UPD_WAIT=false;
async function checkUpdate(){if(!/^https?:/.test(location.protocol)||typeof APP_VER==='undefined')return;
  try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const j=await r.json();
    if(num(j.v)>APP_VER){if(ME&&typeof busyUI==='function'&&busyUI()){if(!UPD_WAIT){UPD_WAIT=true;toast('⬆ '+t('A new version is ready. It will load when you finish this entry.'))}return}
      try{sessionStorage.setItem('mfe_upd',String(j.v))}catch(e){}location.reload()}}catch(e){}}
setInterval(checkUpdate,5*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()});
addEventListener('hashchange',()=>{if(UPD_WAIT){UPD_WAIT=false;setTimeout(checkUpdate,300)}});

/* Labour charge setting as "Tk ___ for every ___ kg" (default 500 Tk per 1000 kg, set once; change it in Settings) */
function labourMigrate(){const S=DB.settings;if(S.labourV2)return;if(!num(S.labourKg))S.labourKg=S.labourPer==='kg'?1:1000;
  if(!num(S.labourRate)){S.labourRate=500;S.labourKg=1000}if(S.labourAuto===undefined)S.labourAuto=true;S.labourV2=true;save()}

/* Owner's instruction (01-01-2027): hasan and rupom can see the dashboard; of the fund accounts they see only Main Outlet Cash */
function userAccessMigrate(){const S=DB.settings;if(!S.labourFrom)S.labourFrom='2027-01-01';if(S.roundTotal===undefined)S.roundTotal=true;if(S.uaV1)return false;const UA={...(S.userAccess||{})};
  for(const u of ['hasan','rupom'])if(!UA[u])UA[u]={dash:1,funds:['a_cash']};S.userAccess=UA;S.uaV1=true;save();return true}
