/* ===== BACKUP CENTRE (dashboard button) =====
   "Back up now & check": makes the Excel backup, reads it back and compares it with the data in the app,
   checks that it can be restored, downloads it, and (when online) makes a server copy and confirms it.
   "Check a backup file": opens any backup file and compares it with the current data, without restoring. */
const BK_SKIP=new Set(['log']);
function bkCounts(d){const o={};for(const c of COLLS)if(Array.isArray(d[c]))o[c]=d[c].length;return o}
const BK_NAMES={products:'Products',parties:'Parties',vouchers:'Invoices (sales, purchases, returns)',payments:'Collections & Payments',expenses:'Expenses',accounts:'Fund Accounts',transfers:'Fund Transfers',loans:'Loans',loanPays:'Loan Installments',dps:'DPS & Deposits',outlets:'Outlets & Stock Lots',adjustments:'Stock Adjustments',categories:'Categories',brands:'Brands',units:'Units',heads:'Expense Heads',staff:'Staff',users:'Users',trash:'Deleted Data',history:'Edit History',log:'Activity Log'};
function bkValid(d){if(!d||typeof d!=='object')return'not a backup';if(!d.settings||typeof d.settings!=='object')return'settings missing';for(const c of COLLS)if(d[c]!==undefined&&!Array.isArray(d[c]))return c+' is damaged';if(!Array.isArray(d.products))return'products missing';return''}
function bkDiff(a,b,loose){const out=[];for(const c of COLLS){if(loose&&BK_SKIP.has(c))continue;const A=a[c]||[],B=b[c]||[];if(!Array.isArray(A)||!Array.isArray(B))continue;if(JSON.stringify(A)!==JSON.stringify(B))out.push(c)}
  const st=x=>{const o={...(x.settings||{})};if(loose)delete o.lastBackup;return JSON.stringify(o)};if(st(a)!==st(b))out.push('settings');return out}

function backupCentre(){if(!(isAdmin()||can('settings'))){toast(t('You do not have access to this section.'),'err');return}
  const res=h('div',{class:'bk-res'});const stats=h('div',{class:'bk-stats'});
  const drawStats=(d,cmp)=>{stats.innerHTML='';const C=bkCounts(d),N=cmp?bkCounts(cmp):null;
    stats.append(h('table',{class:'tb'},h('thead',null,h('tr',null,h('th',null,t('Data')),h('th',{class:'r'},cmp?t('In the file'):t('Records')),cmp?h('th',{class:'r'},t('In the app now')):null,cmp?h('th',null,''):null)),
      h('tbody',null,Object.keys(BK_NAMES).filter(k=>C[k]!==undefined||(N&&N[k]!==undefined)).map(k=>h('tr',null,h('td',null,t(BK_NAMES[k])),h('td',{class:'r'},dg(C[k]||0)),cmp?h('td',{class:'r'},dg(N[k]||0)):null,cmp?h('td',null,(C[k]||0)===(N[k]||0)?h('span',{class:'pos'},'✓'):h('span',{class:'neg'},(C[k]||0)<(N[k]||0)?t('older'):t('more'))):null)))))};
  drawStats(DB);
  const step=(ok,txt,sub)=>{const el=h('div',{class:'bk-step '+(ok===null?'run':ok?'ok':'bad')},h('span',{class:'bk-i'},ok===null?'⟳':ok?'✓':'✗'),h('div',null,h('b',null,txt),sub?h('small',null,sub):null));res.append(el);return el};
  const set=(el,ok,txt,sub)=>{el.className='bk-step '+(ok?'ok':'bad');el.innerHTML='';el.append(h('span',{class:'bk-i'},ok?'✓':'✗'),h('div',null,h('b',null,txt),sub?h('small',null,sub):null))};
  let busy=false;
  const run=async()=>{if(busy)return;busy=true;res.innerHTML='';let allOk=true;const snap=JSON.stringify(DB);const copy=JSON.parse(snap);
    try{
      const s1=step(null,t('Making the backup file…'));let blob,fn='MA-FATEMA_Backup_'+fileStamp()+'.xlsx';
      try{blob=makeXlsx(excelBackupSheets());set(s1,true,t('Backup file made'),fn+' • '+dg((blob.size/1024).toFixed(0))+' KB')}catch(e){set(s1,false,t('Could not make the backup file'),String(e.message||e));allOk=false;throw e}
      const s2=step(null,t('Reading the file back and checking every record…'));let back;
      try{back=await readExcelBackup(await blob.arrayBuffer());const diff=bkDiff(copy,back);const n=Object.values(bkCounts(back)).reduce((a,b)=>a+b,0);
        if(diff.length){set(s2,false,t('The file does not match the data'),diff.map(c=>t(BK_NAMES[c]||c)).join(', '));allOk=false}else set(s2,true,t('Every record matches exactly'),dg(n)+' '+t('records checked, nothing missing or changed'))}catch(e){set(s2,false,t('The file could not be read back'),String(e.message||e));allOk=false}
      const s3=step(null,t('Checking that it can be restored…'));const bad=back?bkValid(back):'no data';
      if(bad){set(s3,false,t('This file could not be restored'),bad);allOk=false}else set(s3,true,t('Ready to restore'),t('Settings → Data → Restore accepts this file'));
      if(allOk){try{downloadBlob(blob,fn);DB.settings.lastBackup=new Date().toISOString();save();step(true,t('Saved to this device'),fn+' — '+t('keep a copy on a pen drive or Google Drive'))}catch(e){step(false,t('Download is not available here'),String(e.message||e));allOk=false}}
      if(typeof srvLive==='function'&&srvLive()){const s4=step(null,t('Making a server copy…'));
        try{await srvPush();await srvBackupNow('Backup from dashboard by '+ME.username);const L=await srvBackups();const last=L&&L[0];const fresh=last&&Date.now()-new Date(last.at).getTime()<5*60*1000;
          if(fresh)set(s4,true,t('Server copy made and confirmed'),new Date(last.at).toLocaleString()+' • '+dg(last.docs)+' '+t('records on the server'));else{set(s4,false,t('Server copy not confirmed'),t('Try again when the internet is stable'));allOk=false}}
        catch(e){set(s4,false,t('Server copy failed'),srvMsg?srvMsg(e):String(e));allOk=false}}
      else step(null,t('Server copy skipped — no internet or not signed in to the server')).className='bk-step skip';
    }catch(e){}
    res.append(h('div',{class:'bk-final '+(allOk?'ok':'bad')},allOk?'✅ '+t('Backup is complete and checked. It works perfectly.'):'⚠ '+t('Backup has a problem. Please see the red line above.')));
    logAct('Backup made and checked: '+(allOk?'OK':'PROBLEM'));busy=false};
  const fi=h('input',{type:'file',accept:'.xlsx,.json,application/json',style:{display:'none'}});
  fi.addEventListener('change',async()=>{const f=fi.files[0];if(!f)return;res.innerHTML='';const s=step(null,t('Opening')+' '+f.name+'…');
    try{const d=/\.xlsx$/i.test(f.name)?await readExcelBackup(await f.arrayBuffer()):JSON.parse(await f.text());const bad=bkValid(d);
      if(bad){set(s,false,t('This file could not be restored'),bad)}else{const same=!bkDiff(JSON.parse(JSON.stringify(DB)),d,true).length;
        set(s,true,t('The file is a good backup and can be restored'),f.name+(same?' • '+t('It is the same as the data in the app now'):' • '+t('Compare the counts below')));drawStats(d,DB)}}
    catch(e){set(s,false,t('This file could not be read'),String(e.message||e))}fi.value=''});
  const last=DB.settings.lastBackup;
  const m=modal('💾 '+t('Backup'),h('div',null,
    h('p',{class:'hint'},last?t('Last backup')+': '+new Date(last).toLocaleString():t('No backup taken yet.')),
    h('div',{class:'pa',style:{margin:'6px 0 12px'}},btn('💾 '+t('Back up now & check'),run,'pri'),btn('{ } '+t('JSON Backup'),()=>jsonBackup()),btn('🔎 '+t('Check a backup file'),()=>fi.click()),fi,btn('⚙ '+t('More backup options'),()=>{m.close();go('settings/data')},'ghost')),
    res,h('h4',{style:{margin:'14px 0 6px'}},t('What is in the backup')),stats),[btn(t('Close'),()=>m.close(),'ghost')],{wide:true})}

/* JSON backup: download the whole data as one .json file, after reading it back and checking every record */
async function jsonBackup(){if(!(isAdmin()||can('settings'))){toast(t('You do not have access to this section.'),'err');return}
  try{const snap=JSON.stringify(DB);const blob=new Blob([snap],{type:'application/json'});const back=JSON.parse(await blob.text());
    const diff=bkDiff(JSON.parse(snap),back);const bad=bkValid(back);if(diff.length||bad){toast('⚠ '+t('Backup has a problem')+': '+(bad||diff.join(', ')),'err');logAct('JSON backup check failed');return}
    const fn='MA-FATEMA_Backup_'+fileStamp()+'.json';downloadBlob(blob,fn);DB.settings.lastBackup=new Date().toISOString();save();
    const n=Object.values(bkCounts(back)).reduce((a,b)=>a+b,0);logAct('JSON backup downloaded and checked ('+n+' records)');
    toast('✅ '+t('JSON backup saved and checked')+': '+fn+' • '+dg(n)+' '+t('records'))}catch(e){toast(t('Download is not available here')+' — '+String(e.message||e),'err')}}
