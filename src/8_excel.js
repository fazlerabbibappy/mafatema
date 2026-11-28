/* ===== EXCEL (.xlsx) WRITER / READER — no internet needed ===== */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zipStore(files,type){const enc=new TextEncoder();const parts=[],central=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name);const d=typeof f.data==='string'?enc.encode(f.data):f.data;const crc=crc32(d);
    const lh=new Uint8Array(30+nm.length),v=new DataView(lh.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(12,0x21,true);v.setUint32(14,crc,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,nm.length,true);lh.set(nm,30);parts.push(lh,d);
    const ch=new Uint8Array(46+nm.length),w=new DataView(ch.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x0800,true);w.setUint16(14,0x21,true);w.setUint32(16,crc,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,nm.length,true);w.setUint32(42,off,true);ch.set(nm,46);central.push(ch);off+=lh.length+d.length}
  const cs=central.reduce((s,c)=>s+c.length,0);const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...central,end],{type})}
const xesc=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function colL(i){let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function sheetXML(rows,opt={}){const w=[];rows.forEach(r=>r.forEach((v,i)=>{const l=Math.min(60,String(v??'').length+2);w[i]=Math.max(w[i]||8,l)}));
  let x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
  if(!opt.raw)x+='<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  if(w.length)x+='<cols>'+w.map((n,i)=>`<col min="${i+1}" max="${i+1}" width="${opt.raw?30:n}" customWidth="1"/>`).join('')+'</cols>';
  x+='<sheetData>'+rows.map((r,ri)=>`<row r="${ri+1}">`+r.map((v,ci)=>{const ref=colL(ci)+(ri+1);const hd=ri===0&&!opt.raw;if(typeof v==='number'&&isFinite(v))return`<c r="${ref}" s="${hd?1:(Number.isInteger(v)?3:2)}"><v>${v}</v></c>`;if(v==null||v==='')return'';return`<c r="${ref}" t="inlineStr"${hd?' s="1"':''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`}).join('')+'</row>').join('')+'</sheetData></worksheet>';return x}
function makeXlsx(sheets){const used=new Set();sheets=sheets.map(s=>{let n=String(s.name).replace(/[\\\/\?\*\[\]:]/g,' ').slice(0,31).trim()||'Sheet';let k=n,i=2;while(used.has(k.toLowerCase()))k=n.slice(0,28)+' '+(i++);used.add(k.toLowerCase());return{...s,name:k}});
  const NS='http://schemas.openxmlformats.org';
  const files=[{name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xesc(s.name)}" sheetId="${i+1}"${s.hidden?' state="hidden"':''} r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`},
    ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:sheetXML(s.rows,{raw:s.raw})}))];
  return zipStore(files,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
function downloadBlob(blob,name){const a=h('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
const fileStamp=()=>{const d=new Date();return today()+'_'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')};
/* table (cols + rows) → sheet rows */
function tableRows(cols,rows,withTotal){const C=cols.filter(c=>c.k||c.v);const out=[C.map(c=>t(c.l))];
  for(const r of rows)out.push(C.map(c=>{const v=c.k==='l'&&r.l!=null?String(r.l).trim():cellVal(c,r);if(isNumCol(c))return v==null||v===''?'':r2(num(v));if(c.t==='date')return v||'';return v==null?'':typeof v==='object'?'':String(v)}));
  if(withTotal&&C.some(c=>c.tot))out.push(C.map((c,i)=>c.tot?r2(sum(rows,r=>cellVal(c,r))):i===0?t('Total'):''));return out}
function exportTableXlsx(title,cols,rows,meta){const head=[[DB.settings.bizName],[title],...(meta?[[meta]]:[]),[]];const body=tableRows(cols,rows,true);
  const blob=makeXlsx([{name:title,rows:body},{name:'Info',rows:[['Business',DB.settings.bizName],['Report',title],['Period / Filter',meta||''],['Exported by',ME?ME.name:''],['Exported at',new Date().toLocaleString()],['Software','Fazle Rabbi Bappy']]}]);
  const fn=String(title).replace(/[^\wঀ-৿-]+/g,'_').slice(0,40)+'_'+fileStamp()+'.xlsx';try{downloadBlob(blob,fn);logAct('Exported to Excel: '+title)}catch(e){toast(t('Download is not available here'),'err')}return fn}
function openGoogleSheets(){try{window.open('https://sheets.new','_blank')}catch(e){}toast(t('Excel file downloaded. In Google Sheets choose File → Import → Upload and select that file.'))}
function excelButtons(getTitle,getCols,getRows,getMeta){return[btn('⬇ '+t('Excel'),()=>exportTableXlsx(getTitle(),getCols(),getRows(),getMeta&&getMeta()),'',{title:t('Download as Excel (.xlsx)')}),btn('🟩 '+t('Google Sheets'),()=>{exportTableXlsx(getTitle(),getCols(),getRows(),getMeta&&getMeta());openGoogleSheets()},'',{title:t('Open in Google Sheets')})]}

/* ===== FULL EXCEL BACKUP ===== */
function excelBackupSheets(){
  const P=x=>partyName(x),A=x=>accName(x),cm=costMap(),sm=stockMap(),ab=accBalances();
  const S=(name,head,rows)=>({name,rows:[head,...rows]});
  const vRows=k=>DB.vouchers.filter(v=>k.includes(v.kind)).sort((a,b)=>ts(a)<ts(b)?-1:1);
  const items=k=>{const o=[];for(const v of vRows(k))for(const i of v.items){const p=byId('products',i.pid)||{};o.push([v.date,v.no,t(KIND[v.kind].l),vParty(v),p.code||'',p.name||'',unitName(p.unit),num(i.qty),num(i.rate),num(i.amount)])}return o};
  const vh=['Date','No','Type','Party','Subtotal','Discount','Carrying','Labour','Commission','Commission Mode','Total','Paid','Due','Account','Vehicle','Delivery','Note','Created By','Edited'];
  const vr=v=>[v.date,v.no,t(KIND[v.kind].l),vParty(v),num(v.subtotal),num(v.discount),num(v.carrying),num(v.labour),num(v.commission),v.commMode||'',num(v.total),num(v.paid),r2(v.total-v.paid),A(v.acc),v.vehicle||'',v.delivery||'',v.note||'',v.createdBy||'',v.editCount||0];
  const json=JSON.stringify(DB);const chunks=[];for(let i=0;i<json.length;i+=30000)chunks.push([json.slice(i,i+30000)]);
  return[
    S('Summary',['Item','Value'],[['Business',DB.settings.bizName],['Backup time',new Date().toLocaleString()],['Backup by',ME?ME.name:''],['Products',DB.products.length],['Parties',DB.parties.length],['Invoices / Vouchers',DB.vouchers.length],['Payments',DB.payments.length],['Expenses',DB.expenses.length],['Total Receivable',r2(sum(DB.parties,p=>Math.max(0,partyBalance(p.id))))],['Total Payable',r2(sum(DB.parties,p=>Math.max(0,-partyBalance(p.id))))],['Stock Value (avg cost)',r2(sum(DB.products,p=>Math.max(0,sm[p.id]||0)*(cm[p.id]||0)))],...DB.accounts.map(a=>[a.name+' balance',r2(ab[a.id]||0)]),['Restore','Settings → Backup & Data → Restore → choose this .xlsx file']]),
    S('Products',['Code','Name','Name (Bangla)','Category','Brand','Size','Unit','Details','Purchase Price','Sale Price','Reorder','Opening Qty','Opening Rate','Current Stock','Avg Cost','Stock Value','Active'],DB.products.map(p=>[p.code||'',p.name,p.nameBn||'',nm(catOf(p)),nm(byId('brands',p.brandId)),nm(byId('sizes',p.sizeId)),unitName(p.unit),Object.entries(p.attrs||{}).map(([k,v])=>k+': '+v).join('; '),num(p.purchasePrice),num(p.salePrice),num(p.reorder),num(p.openingQty),num(p.openingRate),r2(sm[p.id]||0),r2(cm[p.id]||0),r2((sm[p.id]||0)*(cm[p.id]||0)),p.active!==false?'Yes':'No'])),
    S('Parties',['Type','Name','Name (Bangla)','Mobile','Address','Area','Credit Limit','Opening','Opening Type','Current Balance','Dr/Cr'],DB.parties.map(p=>{const b=partyBalance(p.id);return[p.type,p.name,p.nameBn||'',p.phone||'',p.address||'',p.area||'',num(p.creditLimit),num(p.opening),p.openingType||'',Math.abs(b),b>0?'Dr (Receivable)':b<0?'Cr (Payable)':'']})),
    S('Sales',vh,vRows(['sale']).map(vr)),S('Sales Items',['Date','No','Type','Party','Code','Product','Unit','Qty','Rate','Amount'],items(['sale'])),
    S('Purchases',vh,vRows(['purchase']).map(vr)),S('Purchase Items',['Date','No','Type','Party','Code','Product','Unit','Qty','Rate','Amount'],items(['purchase'])),
    S('Returns',vh,vRows(['sret','pret']).map(vr)),S('Return Items',['Date','No','Type','Party','Code','Product','Unit','Qty','Rate','Amount'],items(['sret','pret'])),
    S('Payments',['Date','Receipt No','Type','Party','Amount','Discount','Account','Method','Ref','Note','By'],DB.payments.map(y=>[y.date,y.no,y.type==='receive'?'Received':'Paid',P(y.partyId),num(y.amount),num(y.discount),A(y.acc),y.method||'',y.refNo||'',y.note||'',y.createdBy||''])),
    S('Expenses',['Date','Business','Head','Amount','Account','Note','By'],DB.expenses.map(e=>[e.date,scopeName(e.scope),nm(byId('heads',e.headId)),num(e.amount),A(e.acc),e.note||'',e.createdBy||''])),
    S('Accounts',['Account','Type','Account No','Opening','Current Balance'],DB.accounts.map(a=>[a.name,a.type,a.accNo||'',num(a.opening),r2(ab[a.id]||0)])),
    S('Cash Bank Book',['Date','Account','Ref','Description','In','Out'],moneyFlows().map(f=>[f.date===EARLY?'':f.date,A(f.acc),f.ref,f.desc,f.inA,f.outA])),
    S('Transfers',['Date','Type','From','To','Amount','Note'],DB.transfers.map(x=>[x.date,x.type,A(x.from),A(x.to),num(x.amount),x.note||''])),
    S('Loans',['Type','Lender / Borrower','Loan No','Start','Principal','Rate %','Installment','Principal Paid','Profit Paid','Outstanding','Account'],DB.loans.map(l=>{const s=loanStatus(l);return[l.kind,l.name,l.loanNo||'',l.date,num(l.principal),num(l.rate),num(l.installment),s.paidPrincipal,s.paidProfit,s.outstanding,A(l.acc)]})),
    S('Loan Payments',['Date','Loan','Principal','Profit','Account','Note'],DB.loanPays.map(p=>[p.date,(byId('loans',p.loanId)||{}).name||'',num(p.principal),num(p.profit),A(p.acc),p.note||''])),
    S('Commission',['Date','Supplier','How','Amount','Account','Ref','Note'],DB.commAdj.map(y=>[y.date,P(y.partyId),y.mode,num(y.amount),A(y.acc),y.ref||'',y.note||''])),
    S('Staff',['Name','Designation','Mobile','Joining','Basic','Allowance','Active'],DB.staff.map(s=>[s.name,s.designation||'',s.phone||'',s.joinDate||'',num(s.salary),num(s.allowance),s.active!==false?'Yes':'No'])),
    S('Salary',['Month','Staff','Basic','Allowance','Overtime','Bonus','Deduction','Advance','Net','Paid'],Object.entries(DB.salary).flatMap(([m,sh])=>Object.entries(sh.rows||{}).map(([id,r])=>[m,(byId('staff',id)||{}).name||id,num(r.basic),num(r.allowance),num(r.overtime),num(r.bonus),num(r.deduction),num(r.advance),num(r.net),num(r.paid)]))),
    S('Side Items',['Business','Item','Code','Unit','Opening Qty','Opening Rate','Market Rate'],DB.sideItems.map(i=>[nm(byId('sideBiz',i.bizId)),i.name,i.code||'',i.unit||'',num(i.openingQty),num(i.openingRate),num(i.marketRate)])),
    S('Side Transactions',['Date','Business','Type','Item','Qty','Rate','Charges','Amount','Account','Note'],DB.sideTxns.map(s=>[s.date,nm(byId('sideBiz',s.bizId)),s.type,nm(byId('sideItems',s.itemId)),num(s.qty),num(s.rate),num(s.charges),s.itemId?r2(num(s.qty)*num(s.rate)):num(s.amount),A(s.acc),s.note||''])),
    S('Stock Adjustments',['Date','Product','Qty','Reason','Note','By'],DB.adjustments.map(a=>[a.date,pname(a.pid),num(a.qty),a.reason||'',a.note||'',a.createdBy||''])),
    S('Users',['Username','Name','Role','Active'],DB.users.map(u=>[u.username,u.name,u.role,u.active!==false?'Yes':'No'])),
    S('Activity Log',['Time','User','Type','Activity'],DB.log.map(l=>[new Date(l.t).toLocaleString(),l.u,l.type||'',l.a])),
    S('Edit History',['Time','By','Section','Entry','Changed Fields'],DB.history.map(x=>[new Date(x.at).toLocaleString(),x.by,COLL_L[x.coll]||x.coll,x.label,diffRows(x.before,x.after).map(d=>d.k+': '+d.o+' → '+d.n).join(' | ').slice(0,2000)])),
    S('Deleted Data',['Deleted At','By','Section','Entry'],DB.trash.map(x=>[new Date(x.at).toLocaleString(),x.by,COLL_L[x.coll]||x.coll,x.label])),
    {name:'_data',rows:[['MFE-DMS-BACKUP v1 — do not edit this sheet'],...chunks],hidden:true,raw:true}]}
function downloadExcelBackup(reason){const fn='MA-FATEMA_Backup_'+fileStamp()+'.xlsx';downloadBlob(makeXlsx(excelBackupSheets()),fn);DB.settings.lastBackup=new Date().toISOString();save();logAct('Excel backup downloaded'+(reason?' ('+reason+')':''));return fn}
/* read .xlsx backup back */
async function unzipEntries(buf){const u=new Uint8Array(buf),dv=new DataView(buf);let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('Not a zip');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out={};const dec=new TextDecoder();
  for(let i=0;i<n;i++){const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);const name=dec.decode(u.slice(p+46,p+46+nl));
    const lnl=dv.getUint16(lo+26,true),lxl=dv.getUint16(lo+28,true);const data=u.slice(lo+30+lnl+lxl,lo+30+lnl+lxl+csize);out[name]={method,data};p+=46+nl+xl+cl}
  const get=async name=>{const f=out[name];if(!f)return null;if(f.method===0)return dec.decode(f.data);const ds=new DecompressionStream('deflate-raw');const s=new Blob([f.data]).stream().pipeThrough(ds);return await new Response(s).text()};return{names:Object.keys(out),get}}
async function readExcelBackup(buf){const z=await unzipEntries(buf);const P=new DOMParser();const wb=P.parseFromString(await z.get('xl/workbook.xml'),'application/xml');
  const sh=[...wb.getElementsByTagName('sheet')].find(s=>s.getAttribute('name')==='_data');if(!sh)throw new Error('This Excel file is not a MA-FATEMA backup');
  const rid=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const rels=P.parseFromString(await z.get('xl/_rels/workbook.xml.rels'),'application/xml');const rel=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===rid);let tg=rel.getAttribute('Target').replace(/^\/?xl\//,'').replace(/^\//,'');
  const sx=P.parseFromString(await z.get('xl/'+tg),'application/xml');let ss=[];const sst=await z.get('xl/sharedStrings.xml');if(sst){ss=[...P.parseFromString(sst,'application/xml').getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(x=>x.textContent).join(''))}
  const rows=[...sx.getElementsByTagName('row')].slice(1);let json='';for(const r of rows){const c=r.getElementsByTagName('c')[0];if(!c)continue;const ty=c.getAttribute('t');if(ty==='s')json+=ss[+c.getElementsByTagName('v')[0].textContent]||'';else json+=[...c.getElementsByTagName('t')].map(x=>x.textContent).join('')||(c.getElementsByTagName('v')[0]||{}).textContent||''}
  return JSON.parse(json)}

/* ===== PROTECTED DANGER ACTIONS (password + Excel backup first) ===== */
function secureDanger(title,warning,action){
  const pw=h('input',{type:'password',class:'inp',autocomplete:'current-password',placeholder:t('Your password')});
  const box=h('div',null,h('div',{class:'card',style:{borderColor:'var(--danger)'}},h('b',{class:'neg'},'⚠ '+warning)),
    h('ol',{class:'hint',style:{lineHeight:1.8}},h('li',null,t('Enter your own login password.')),h('li',null,t('A full Excel backup (.xlsx) of all data will download automatically. Keep it safe — it can restore everything.')),h('li',null,t('Then confirm once more to continue.'))),
    h('label',{class:'fld'},h('span',null,t('Password')+' — '+ME.username),pw));
  const go2=async()=>{if(ME.pw!==pwHash(ME.username,pw.value)){toast(t('Wrong password'),'err');pw.select();logAct('Failed password for: '+title);return}
    let fn;try{fn=downloadExcelBackup(title)}catch(e){toast(t('Backup failed — nothing was deleted.'),'err');return}
    m.close();await new Promise(r=>setTimeout(r,700));
    if(await confirmBox(t('Excel backup downloaded')+': '+fn+'. '+t('Check that the file is saved, then continue.')+' '+warning,t('Yes, continue'))){action();}else toast(t('Cancelled — nothing was deleted.'))};
  const m=modal('🔐 '+title,box,[btn(t('Cancel'),()=>m.close(),'ghost'),btn('⬇ '+t('Download Excel Backup & Continue'),go2,'danger',{'data-submit':1})]);setTimeout(()=>pw.focus(),60)}
