/* ===== BUSINESS ENGINE ===== */
const KIND={
  sale:{party:'customer',stock:-1,bal:1,cash:1,mod:'sales',l:'Sale',list:'sale'},
  purchase:{party:'supplier',stock:1,bal:-1,cash:-1,mod:'purchases',l:'Purchase',list:'purchase'},
  sret:{party:'customer',stock:1,bal:-1,cash:-1,mod:'returns',l:'Sales Return',list:'ret'},
  pret:{party:'supplier',stock:-1,bal:1,cash:1,mod:'returns',l:'Purchase Return',list:'ret'}};
const EARLY='0000-00-00';
function pname(id){const p=byId('products',id);return p?nm(p):'?'}
function partyName(id){const p=byId('parties',id);return p?nm(p):''}
function vParty(v){return v.partyId==='p_walk'&&v.custName?v.custName:partyName(v.partyId)}
function accName(id){const a=byId('accounts',id);return a?nm(a):''}
function unitName(id){const u=byId('units',id);return u?nm(u):''}
function catOf(p){return byId('categories',p&&p.catId)}
function prodSub(p){return[nm(catOf(p)),nm(byId('brands',p.brandId)),nm(byId('sizes',p.sizeId)),...Object.values(p.attrs||{}).filter(Boolean)].filter(Boolean).join(' • ')}
function nextNo(kind){const pre=DB.settings.prefix[kind]||'';const src=kind==='pay'?DB.payments:DB.vouchers.filter(v=>v.kind===kind);let mx=0;src.forEach(v=>{const m=String(v.no||'').match(/(\d+)\s*$/);if(m)mx=Math.max(mx,+m[1])});return pre+String(mx+1).padStart(5,'0')}
const ts=x=>(x.date||'')+'|'+(x.createdAt||'');

/* stock movements */
function stockMoves(exclude){
  const M=[];
  for(const p of DB.products){if(num(p.openingQty))M.push({date:p.openingDate||EARLY,pid:p.id,inQ:num(p.openingQty),outQ:0,rate:num(p.openingRate),type:'Opening Stock',ref:'',party:'',outlet:'o_main',o:0})}
  for(const v of DB.vouchers){if(v.id===exclude)continue;const k=KIND[v.kind];if(!k)continue;for(const it of v.items||[]){const q=num(it.qty);M.push({date:v.date,pid:it.pid,inQ:k.stock>0?q:0,outQ:k.stock<0?q:0,rate:num(it.rate),type:k.l,ref:v.no,party:vParty(v),outlet:v.outletId,vid:v.id,o:1,c:v.createdAt||''})}}
  for(const a of DB.adjustments){const q=num(a.qty);M.push({date:a.date,pid:a.pid,inQ:q>0?q:0,outQ:q<0?-q:0,rate:num(a.rate),type:'Adjustment',ref:a.reason||'',party:a.note||'',outlet:a.outletId||'o_main',o:2,c:a.createdAt||''})}
  return M.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.o-b.o)||((a.c||'')<(b.c||'')?-1:1));
}
function stockMap(upto,outlet,exclude){const m={};for(const x of stockMoves(exclude)){if(upto&&x.date>upto)continue;if(outlet&&x.outlet!==outlet)continue;m[x.pid]=(m[x.pid]||0)+x.inQ-x.outQ}return m}
function stockOf(pid,upto,exclude){return stockMap(upto,null,exclude)[pid]||0}
function costMap(upto){const q={},v={};for(const p of DB.products){q[p.id]=num(p.openingQty);v[p.id]=num(p.openingQty)*num(p.openingRate)}for(const x of DB.vouchers){if(x.kind!=='purchase'||(upto&&x.date>upto))continue;for(const it of x.items||[]){q[it.pid]=(q[it.pid]||0)+num(it.qty);v[it.pid]=(v[it.pid]||0)+num(it.qty)*num(it.rate)}}const c={};for(const p of DB.products){c[p.id]=q[p.id]>0?v[p.id]/q[p.id]:num(p.purchasePrice)}return c}

/* party ledger: + = receivable (Dr), - = payable (Cr) */
function partyEntries(pid,exclude){
  const p=byId('parties',pid);if(!p)return[];const E=[];
  if(num(p.opening))E.push({date:p.openingDate||EARLY,ref:'',desc:t('Opening Balance'),dr:p.openingType==='cr'?0:num(p.opening),cr:p.openingType==='cr'?num(p.opening):0,o:0,c:''});
  for(const v of DB.vouchers){if(v.partyId!==pid||v.id===exclude)continue;const k=KIND[v.kind];const tot=num(v.total),pd=num(v.paid);const d=t(k.l)+(v.items?' ('+v.items.map(i=>pname(i.pid)+' '+fq(i.qty)).join(', ')+')':'');
    E.push({date:v.date,ref:v.no,desc:d+(v.commission?' — '+t('Commission')+' ৳'+fmt(v.commission)+' ('+(v.commMode==='now'?t('deducted'):t('receivable later'))+')':''),dr:k.bal>0?tot:0,cr:k.bal<0?tot:0,o:1,c:v.createdAt||'',vid:v.id});
    if(pd)E.push({date:v.date,ref:v.no,desc:(k.cash>0?t('Paid at invoice'):t('Paid at invoice'))+' — '+accName(v.acc),dr:k.bal<0?pd:0,cr:k.bal>0?pd:0,o:1,c:(v.createdAt||'')+'z'})}
  for(const y of DB.payments){if(y.partyId!==pid||y.id===exclude)continue;const a=num(y.amount),ds=num(y.discount);
    if(y.type==='receive'){E.push({date:y.date,ref:y.no,desc:t('Payment Received')+' — '+accName(y.acc)+(y.note?' — '+y.note:''),dr:0,cr:a,o:2,c:y.createdAt||''});if(ds)E.push({date:y.date,ref:y.no,desc:t('Discount Allowed'),dr:0,cr:ds,o:2,c:(y.createdAt||'')+'z'})}
    else{E.push({date:y.date,ref:y.no,desc:t('Payment Made')+' — '+accName(y.acc)+(y.note?' — '+y.note:''),dr:a,cr:0,o:2,c:y.createdAt||''});if(ds)E.push({date:y.date,ref:y.no,desc:t('Discount Received'),dr:ds,cr:0,o:2,c:(y.createdAt||'')+'z'})}}
  for(const y of DB.commAdj){if(y.partyId!==pid||y.id===exclude||y.mode!=='adjust')continue;E.push({date:y.date,ref:y.ref||'',desc:t('Commission adjusted with balance')+(y.note?' — '+y.note:''),dr:num(y.amount),cr:0,o:3,c:y.createdAt||''})}
  return E.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.o-b.o)||(a.c<b.c?-1:1));
}
function partyBalance(pid,upto,exclude){let b=0;for(const e of partyEntries(pid,exclude)){if(upto&&e.date>upto)continue;b+=e.dr-e.cr}return r2(b)}
function balanceBefore(v){const key=ts(v);let b=0;for(const e of partyEntries(v.partyId,v.id)){if((e.date||'')+'|'+(e.c||'')<key)b+=e.dr-e.cr}return r2(b)}

/* money flows across all accounts */
function moneyFlows(){
  const F=[];const push=(date,acc,inA,outA,desc,ref,kind,c,ex)=>{if(!acc||(!inA&&!outA))return;F.push(Object.assign({date:date||EARLY,acc,inA:r2(inA),outA:r2(outA),desc,ref:ref||'',kind,c:c||''},ex||{}))};
  for(const a of DB.accounts)push(a.openingDate,a.id,num(a.opening)>0?num(a.opening):0,num(a.opening)<0?-num(a.opening):0,t('Opening Balance'),'','opening');
  for(const v of DB.vouchers){const k=KIND[v.kind];const pd=num(v.paid);if(!pd)continue;push(v.date,v.acc,k.cash>0?pd:0,k.cash<0?pd:0,t(k.l)+' — '+vParty(v),v.no,v.kind,v.createdAt,{pid:v.partyId})}
  for(const y of DB.payments)push(y.date,y.acc,y.type==='receive'?num(y.amount):0,y.type==='pay'?num(y.amount):0,(y.type==='receive'?t('Received from'):t('Paid to'))+' '+partyName(y.partyId),y.no,'payment',y.createdAt,{pid:y.partyId});
  for(const e of DB.expenses){const a=num(e.amount);const hd=byId('heads',e.headId);push(e.date,e.acc,a<0?-a:0,a>0?a:0,(a<0?t('Income'):t('Expense'))+' — '+nm(hd)+(e.note?' — '+e.note:''),'','expense',e.createdAt,{hd:e.headId})}
  for(const l of DB.loans){push(l.date,l.acc,l.kind==='taken'?num(l.principal):0,l.kind==='given'?num(l.principal):0,(l.kind==='taken'?t('Loan Received'):t('Loan Given'))+' — '+l.name,'','loan')}
  for(const p of DB.loanPays){const l=byId('loans',p.loanId);if(!l)continue;const a=num(p.principal)+num(p.profit);push(p.date,p.acc,l.kind==='given'?a:0,l.kind==='taken'?a:0,(l.kind==='taken'?t('Loan Repayment'):t('Loan Collection'))+' — '+l.name,'','loanpay',p.createdAt)}
  for(const s of DB.sideTxns){const b=byId('sideBiz',s.bizId);const it=byId('sideItems',s.itemId);const amt=num(s.qty)*num(s.rate);const ch=num(s.charges);const lbl=nm(b)+': '+(s.type==='buy'?t('Buy'):t('Sell'))+' '+nm(it);
    if(s.type==='buy')push(s.date,s.acc,0,amt+ch,lbl,'','side',s.createdAt);else if(s.type==='sell')push(s.date,s.acc,amt-ch,0,lbl,'','side',s.createdAt);
    else if(s.type==='invest')push(s.date,s.acc,0,num(s.amount),nm(b)+': '+t('Fund Invested'),'','side',s.createdAt);else if(s.type==='withdraw')push(s.date,s.acc,num(s.amount),0,nm(b)+': '+t('Fund Withdrawn'),'','side',s.createdAt);else if(s.type==='income')push(s.date,s.acc,num(s.amount),0,nm(b)+': '+t('Dividend / Income'),'','side',s.createdAt)}
  for(const y of DB.commAdj)if(y.mode==='cash')push(y.date,y.acc,num(y.amount),0,t('Commission received from')+' '+partyName(y.partyId),y.ref,'commission',y.createdAt);
  for(const x of DB.transfers){if(x.type==='transfer'){push(x.date,x.from,0,num(x.amount),t('Transfer to')+' '+accName(x.to)+(x.note?' — '+x.note:''),'','transfer',x.createdAt,{cp:x.to});push(x.date,x.to,num(x.amount),0,t('Transfer from')+' '+accName(x.from)+(x.note?' — '+x.note:''),'','transfer',x.createdAt,{cp:x.from})}
    else if(x.type==='adjust')push(x.date,x.acc,num(x.amount)>0?num(x.amount):0,num(x.amount)<0?-num(x.amount):0,t('Balance Adjustment')+(x.reason?' — '+x.reason:''),'','adjust',x.createdAt);
    else if(x.type==='deposit')push(x.date,x.to,num(x.amount),0,t('Capital / Deposit')+(x.note?' — '+x.note:''),'','deposit',x.createdAt);else push(x.date,x.from,0,num(x.amount),t('Owner Withdrawal')+(x.note?' — '+x.note:''),'','withdraw',x.createdAt)}
  return F.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.c<b.c?-1:1));
}
function accBalances(upto){const m={};DB.accounts.forEach(a=>m[a.id]=0);for(const f of moneyFlows()){if(upto&&f.date>upto)continue;m[f.acc]=(m[f.acc]||0)+f.inA-f.outA}return m}

/* loans */
function loanStatus(l,upto){const P=DB.loanPays.filter(p=>p.loanId===l.id&&(!upto||p.date<=upto));const pp=sum(P,p=>p.principal),pf=sum(P,p=>p.profit);return{paidPrincipal:pp,paidProfit:pf,outstanding:r2(num(l.principal)-pp),pays:P}}

/* side business */
function sideCalc(bizId,range){
  const items=DB.sideItems.filter(i=>i.bizId===bizId);const st={};
  items.forEach(i=>st[i.id]={qty:num(i.openingQty),cost:num(i.openingQty)*num(i.openingRate),profit:0,buyQ:0,buyA:0,sellQ:0,sellA:0,last:num(i.openingRate)});
  let invested=0,withdrawn=0,income=0,charges=0,realized=0;const fund={};
  const T=DB.sideTxns.filter(s=>s.bizId===bizId).sort((a,b)=>ts(a)<ts(b)?-1:1);
  for(const s of T){const inr=!range||inR(s.date,range);const x=st[s.itemId];const amt=num(s.qty)*num(s.rate),ch=num(s.charges);
    if(s.type==='buy'&&x){x.qty+=num(s.qty);x.cost+=amt+ch;x.last=num(s.rate);if(inr){x.buyQ+=num(s.qty);x.buyA+=amt+ch;charges+=ch;fund[s.acc]=(fund[s.acc]||0)-(amt+ch)}}
    else if(s.type==='sell'&&x){const avg=x.qty>0?x.cost/x.qty:0;const cogs=avg*num(s.qty);x.cost-=cogs;x.qty-=num(s.qty);x.last=num(s.rate);const pr=amt-ch-cogs;if(inr){x.profit+=pr;realized+=pr;x.sellQ+=num(s.qty);x.sellA+=amt-ch;charges+=ch;fund[s.acc]=(fund[s.acc]||0)+(amt-ch)}}
    else if(inr){if(s.type==='invest'){invested+=num(s.amount);fund[s.acc]=(fund[s.acc]||0)-num(s.amount)}else if(s.type==='withdraw'){withdrawn+=num(s.amount);fund[s.acc]=(fund[s.acc]||0)+num(s.amount)}else if(s.type==='income'){income+=num(s.amount);fund[s.acc]=(fund[s.acc]||0)+num(s.amount)}}}
  const exp=sum(DB.expenses.filter(e=>e.scope===bizId&&(!range||inR(e.date,range))),e=>e.amount);
  let hold=0,mkt=0;items.forEach(i=>{const x=st[i.id];hold+=x.cost;mkt+=x.qty*(num(i.marketRate)||x.last)});
  return{items,st,invested,withdrawn,income,charges,realized,exp,net:realized+income-exp,hold,mkt,fund};
}

/* ===== LAYOUT / ROUTER ===== */
let CUR='dashboard';
function go(path){if(location.hash==='#/'+path)route();else location.hash='#/'+path}
window.addEventListener('hashchange',route);
function navDef(){return[
  ['dashboard','📊','Dashboard','dashboard'],
  {g:'Sales'},['voucher/sale','🧾','New Sale / Invoice','sales'],['vouchers/sale','📄','Sales List','sales'],['labour','👷','Labour Bill','sales'],['voucher/sret','↩','Sales Return','returns'],
  {g:'Purchase'},['voucher/purchase','📥','New Purchase','purchases'],['vouchers/purchase','📋','Purchase List','purchases'],['commission','💹','Purchase Commission','purchases'],['voucher/pret','↪','Purchase Return','returns'],['vouchers/ret','🔁','Returns List','returns'],
  {g:'Money'},['payments','💳','Collection & Payment','payments'],['banking','🏦','BANKING','accounts'],['accounts','🏧','Fund Accounts','accounts'],['dps','🏛','DPS & Fixed Deposits','accounts'],['expenses','💸','Expenses','expenses'],['loans','🤝','Loans','loans'],
  {g:'Inventory'},['products','🧱','Products','products'],['stock','📦','Stock Status','inventory'],['opening-stock','🗃','Opening Stock','inventory'],['adjust','⚖','Stock Adjustment','inventory'],
  {g:'Parties'},['parties/customer','👥','Customers','parties'],['parties/supplier','🚚','Suppliers','parties'],['opening-bal','📒','Opening Balances','parties'],
  {g:'Staff'},['staff','🧑‍💼','Staff List','salary'],['salary','🗓','Salary Sheet','salary'],
  {g:'Stock Business'},['stockbiz','📦','Stock Business','side'],...DB.outlets.filter(o=>o.kind==='lot'&&o.status!=='closed').map(o=>['lot/'+o.id,'▫',nm(o),'side',true]),...DB.sideBiz.filter(b=>b.status!=='closed'&&DB.sideTxns.some(x=>x.bizId===b.id)).map(b=>['side/'+b.id,'📈',nm(b),'side',true]),
  {g:'System'},['statement','📊','Daily Statement','reports'],['reports','📑','Reports','reports'],['settings','⚙','Settings','settings'],['users','🔐','Users & Access','users']]}
function sidebar(){
  const nav=h('nav',{class:'nav'});let pendingG=null;
  for(const n of navDef()){if(!Array.isArray(n)){pendingG=n.g;continue}if(!can(n[3])||((n[0]==='adjust'||n[0]==='opening-stock'||n[0]==='opening-bal')&&!isAdmin())||((n[0]==='banking'||n[0]==='dps')&&fundLimit()))continue;if(pendingG){nav.append(h('div',{class:'nav-g'},t(pendingG)));pendingG=null}
    nav.append(h('a',{href:'#/'+n[0],'data-r':n[0],onclick:()=>document.body.classList.remove('nav-open')},h('i',null,n[1]),h('span',null,n[4]?n[2]:t(n[2]))))}
  return h('aside',{class:'side'},h('div',{class:'brand'},DB.settings.invoice.logo?h('img',{src:DB.settings.invoice.logo,class:'logo-img',alt:''}):h('div',{class:'logo-mark'},'MF'),h('div',null,h('b',null,isBn()?DB.settings.bizNameBn||DB.settings.bizName:DB.settings.bizName),h('small',null,t('Proprietor')+': '+(isBn()?DB.settings.proprietorBn||DB.settings.proprietor:DB.settings.proprietor)),h('small',null,nm(DB.outlets[0])))),nav,h('div',{class:'credit'},t('Software by')+' '+DB.settings.developer));
}
function topbar(){
  const gi=h('input',{id:'gsearch',class:'inp',placeholder:t('Search products, parties, invoices, pages... (Ctrl+K)'),autocomplete:'off'});
  const res=h('div',{class:'gs-res'});let R=[],hi=0;
  const draw=()=>{const q=gi.value.trim();R=q?globalSearch(q):[];hi=0;res.innerHTML='';R.slice(0,40).forEach((r,i)=>res.append(h('div',{class:i===hi?'hi':'',onmousedown:e=>{e.preventDefault();open(r)}},r.l,h('small',null,drcr(r.s)))));res.style.display=R.length?'block':'none'};
  const open=r=>{res.style.display='none';gi.value='';gi.blur();r.go()};
  gi.addEventListener('input',draw);gi.addEventListener('blur',()=>setTimeout(()=>res.style.display='none',150));
  gi.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();hi=Math.min(hi+1,R.length-1)}else if(e.key==='ArrowUp'){e.preventDefault();hi=Math.max(0,hi-1)}else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();R[hi]&&open(R[hi]);return}else if(e.key==='Escape'){gi.value='';res.style.display='none';return}else return;[...res.children].forEach((c,i)=>c.classList.toggle('hi',i===hi));res.children[hi]&&res.children[hi].scrollIntoView({block:'nearest'})});
  return h('header',{class:'top'},btn('☰',()=>document.body.classList.toggle('nav-open'),'ghost burger'),h('div',{class:'navbtns'},btn('‹',()=>history.back(),'sm nb',{title:t('Back (previous page)')}),btn('›',()=>history.forward(),'sm nb',{title:t('Forward (next page)')}),btn('⟳',e=>refreshNow(e.currentTarget),'sm nb',{title:t('Refresh')})),h('div',{class:'gs no-enter'},gi,res),h('button',{type:'button',id:'bell',class:'btn sm nb bell',title:t('Alerts'),onclick:showAlerts},'🔔',h('i')),
    can('sales',2)?btn('+ '+t('Sale'),()=>go('voucher/sale'),'pri sm'):null,
    typeof cloudChip==='function'&&srvOn()?cloudChip():null,
    btn(isBn()?'English':'বাংলা',()=>{DB.settings.lang=isBn()?'en':'bn';save();renderApp()},'sm',{title:t('Language')}),
    btn(themeIcon(),()=>{DB.settings.theme=nextTheme();save();applyTheme();renderApp();toast(t('Theme')+': '+t(({light:'Light',dark:'Dark',auto:'Auto (follows the phone / computer)'})[DB.settings.theme]))},'sm',{title:t('Theme')+': '+t(({light:'Light',dark:'Dark',auto:'Auto'})[DB.settings.theme]||'Light')}),
    h('span',{class:'uchip'},'👤 '+ME.name+(ME.username&&ME.username!==ME.name?' ('+ME.username+')':'')),btn(t('Logout'),logout,'sm ghost'));
}
/* invoice number match: full number, or just the last digits ("45" finds INV-00045) */
function invMatch(v,q){q=String(q||'').trim().toLowerCase();if(!q||!v.no)return false;const no=String(v.no).toLowerCase();if(/^\d+$/.test(q)){const d=(no.match(/(\d+)\D*$/)||[])[1];return!!d&&(d.endsWith(q)&&(+d===+q||q.length>=2))}return q.length>=3&&no.includes(q)}
function findInvoice(){const q=h('input',{class:'inp',placeholder:t('Invoice number, or just the last digits (e.g. 45)'),autocomplete:'off'});const box=h('div');
  const draw=()=>{box.innerHTML='';const v=q.value.trim();if(!v)return;const R=DB.vouchers.filter(x=>can(KIND[x.kind].mod)&&invMatch(x,v)).sort((a,b)=>ts(b)<ts(a)?-1:1);box.append(tbl([{l:'Date',k:'date',t:'date'},{l:'No',k:'no'},{l:'Type',v:r=>t(KIND[r.kind].l)},{l:'Party',v:r=>vParty(r)},{l:'Total',k:'total',t:'money'},{l:'Due',v:r=>r2(r.total-r.paid),t:'money'}],R,{click:r=>{m.close();previewVoucher(r)},empty:t('No invoice found')}))};
  q.addEventListener('input',draw);const m=modal('🔎 '+t('Find Invoice'),h('div',{class:'no-enter'},q,box),[],{wide:true});setTimeout(()=>q.focus(),60)}
function globalSearch(q){
  const out=[];const add=(l,s,g,text)=>{if(matchQ(q,l+' '+s+' '+(text||'')))out.push({l,s,go:g})};
  for(const n of navDef())if(Array.isArray(n)&&can(n[3])&&!((n[0]==='adjust'||n[0]==='opening-stock'||n[0]==='opening-bal')&&!isAdmin())&&!((n[0]==='banking'||n[0]==='dps')&&fundLimit()))add((n[4]?n[2]:t(n[2])),t('Page'),()=>go(n[0]),n[2]);
  if(can('reports'))for(const r of REPORTS)add(t(r.l),t('Report')+' • '+t(r.g),()=>openReport(r.k),r.l);
  if(can('products'))for(const p of DB.products)add(nm(p),t('Product')+' • '+prodSub(p)+' • '+t('Stock')+': '+fq(stockOf(p.id))+' '+unitName(p.unit),()=>openReport('productHistory',{product:p.id}),p.code+' '+p.name+' '+(p.nameBn||''));
  if(can('parties'))for(const p of DB.parties)add(nm(p),[p.type==='supplier'?t('Supplier'):t('Customer'),p.phone,balTxt(partyBalance(p.id),true)].filter(Boolean).join(' • '),()=>openReport(p.type==='supplier'?'suppLedger':'custLedger',{party:p.id}),p.name+' '+(p.nameBn||'')+' '+(p.address||''));
  const hits=[];for(const v of DB.vouchers){const k=KIND[v.kind];if(!can(k.mod))continue;if(invMatch(v,q)){hits.push({l:v.no+' — '+vParty(v),s:'🔎 '+t(k.l)+' • '+fd(v.date)+' • '+tk(v.total),go:()=>previewVoucher(v)});continue}add(v.no+' — '+vParty(v),t(k.l)+' • '+fd(v.date)+' • '+tk(v.total),()=>previewVoucher(v),v.custPhone||'')}
  return[...hits,...out];
}
function markNav(){document.body.classList.remove('nav-open');const r=(location.hash.slice(2)||'dashboard');$$('.nav a,.bnav a').forEach(a=>a.classList.toggle('on',r===a.dataset.r||r.startsWith(a.dataset.r+'/')&&a.dataset.r.includes('/')))}
const effTheme=()=>DB.settings.theme==='auto'?(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):DB.settings.theme;
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(DB&&DB.settings.theme==='auto')applyTheme()})}catch(e){}
const nextTheme=()=>({light:'dark',dark:'auto',auto:'light'})[DB.settings.theme]||'dark';
const themeIcon=()=>({light:'☀',dark:'🌙',auto:'🌓'})[DB.settings.theme]||'☀';
function applyTheme(){applyBnFont();document.documentElement.dataset.theme=effTheme();document.documentElement.lang=isBn()?'bn':'en'}
/* ===== ALERTS: negative stock, low stock, sales made without stock ===== */
/* low-stock level: the product's own reorder level, else 500 kg / 0.5 ton / 50 bags (Settings → Preferences → Alerts) */
function lowLevel(p){if(num(p.reorder)>0)return num(p.reorder);const u=(unitName(p.unit)||'').toLowerCase(),S=DB.settings;if(/^(kg|কেজি)$/.test(u))return num(S.alertKg??500);if(/^(ton|টন)$/.test(u))return num(S.alertKg??500)/1000;if(/^(bag|ব্যাগ)$/.test(u))return num(S.alertBag??50);return 0}
function alertsNow(){const sm=stockMap();const A=[];const S=DB.settings;const moved=new Set(stockMoves().map(x=>x.pid));
  if(S.alertNegative!==false)for(const p of DB.products){const q=sm[p.id]||0;if(q<-0.0005)A.push({k:'neg',p,q})}
  if(S.alertLow!==false)for(const p of DB.products){const q=sm[p.id]||0,lv=lowLevel(p);if(p.active!==false&&lv>0&&moved.has(p.id)&&q>=0&&q<lv)A.push({k:'low',p,q,lv})}
  return A}
function drawBell(){const b=document.getElementById('bell');if(!b)return;const n=alertsNow().filter(a=>a.k==='neg').length+alertsNow().filter(a=>a.k==='low').length;b.querySelector('i').textContent=n?dg(n>99?'99+':n):'';b.classList.toggle('has',!!n)}
function showAlerts(){const A=alertsNow();const neg=A.filter(a=>a.k==='neg'),low=A.filter(a=>a.k==='low');const recent=DB.log.filter(l=>l.type==='alert').slice(0,30);
  const pc=[{l:'Product',v:a=>nm(a.p)},{l:'Stock',v:a=>fq(a.q)+' '+unitName(a.p.unit),cls:a=>a.q<0?'neg b':'b'},{l:'Alert below',v:a=>{const lv=a.lv||lowLevel(a.p);return lv?fq(lv)+' '+unitName(a.p.unit):''}}];
  const m=modal('🔔 '+t('Alerts'),h('div',null,
    h('h3',{class:'neg'},'⛔ '+t('Negative stock (sold more than you have)')+' — '+dg(neg.length)),neg.length?tbl(pc,neg,{click:a=>{m.close();go('stock')}}):h('p',{class:'mut'},t('None')),
    h('h3',{style:{marginTop:'16px'}},'⚠ '+t('Low stock')+' — '+dg(low.length)),low.length?tbl(pc,low,{click:a=>{m.close();go('stock')}}):h('p',{class:'mut'},t('None')),
    h('h3',{style:{marginTop:'16px'}},'🧾 '+t('Recent sales without enough stock')),recent.length?tbl([{l:'Time',v:r=>new Date(r.t).toLocaleString()},{l:'By',k:'u'},{l:'Details',v:r=>String(r.a).replace(/^⚠\s*/,'')}],recent):h('p',{class:'mut'},t('None')),
    h('p',{class:'hint'},t('Turn these alerts on or off in Settings → Preferences → Alerts.'))),[btn('📦 '+t('Stock Status'),()=>{m.close();go('stock')})],{wide:true})}
/* refresh: get the latest from the server (if signed in online) and redraw this page */
async function refreshNow(b){if(b)b.classList.add('spin');try{if(typeof srvLive==='function'&&srvLive())await srvSyncNow();route();toast('⟳ '+t('Refreshed'))}catch(e){route();toast(typeof srvMsg==='function'?srvMsg(e):String(e),'err')}finally{setTimeout(()=>b&&b.classList.remove('spin'),400)}}
function renderApp(){applyTheme();const root=$('#root');root.innerHTML='';closeCombos();if(!ME){renderLogin();return}root.append(h('div',{class:'app'},sidebar(),h('div',{class:'side-ov',onclick:()=>document.body.classList.remove('nav-open')}),h('div',{class:'main'},topbar(),h('div',{id:'view'})),bottomNav()));route()}
function bottomNav(){const it=[['dashboard','🏠','Home','dashboard'],['voucher/sale','🧾','Sale','sales'],['payments','💳','Collection','payments'],['reports','📑','Reports','reports']].filter(x=>can(x[3]));
  return h('nav',{class:'bnav'},it.map(x=>h('a',{href:'#/'+x[0],'data-r':x[0]},h('i',null,x[1]),h('span',null,t(x[2])))),h('a',{href:'javascript:void 0',onclick:()=>document.body.classList.toggle('nav-open')},h('i',null,'☰'),h('span',null,t('Menu'))))}
const ROUTES={};
function route(){if(!ME)return;closeCombos();$$('.ov').forEach(o=>o.remove());const parts=(location.hash.slice(2)||'dashboard').split('/');const v=$('#view');if(!v)return;v.innerHTML='';markNav();try{drawBell()}catch(e){}const fn=ROUTES[parts[0]];CUR=parts.join('/');
  if(!fn){v.append(h('div',{class:'page'},h('div',{class:'card empty'},'Page not found')));return}
  try{fn(v,...parts.slice(1))}catch(err){console.error(err);v.append(h('div',{class:'page'},h('div',{class:'card'},h('b',null,'Error: '),err.message)))}
  window.scrollTo(0,0)}
function logout(){if(ME)logAct('Logged out');if(typeof srvLogout==='function')srvLogout();ME=null;try{sessionStorage.removeItem('mfe_user')}catch(e){}location.hash='';renderApp()}

/* ===== QURAN WIDGET ===== */
const QURAN=[
 {a:'وَأَحَلَّ اللَّهُ الْبَيْعَ وَحَرَّمَ الرِّبَا',r:'Surah Al-Baqarah 2:275',rb:'সূরা আল-বাকারা ২:২৭৫',en:'Allah has made trade lawful and has forbidden riba (interest).',bn:'আল্লাহ ব্যবসাকে হালাল করেছেন এবং সুদকে হারাম করেছেন।'},
 {a:'يَا أَيُّهَا الَّذِينَ آمَنُوا لَا تَأْكُلُوا أَمْوَالَكُم بَيْنَكُم بِالْبَاطِلِ إِلَّا أَن تَكُونَ تِجَارَةً عَن تَرَاضٍ مِّنكُمْ',r:'Surah An-Nisa 4:29',rb:'সূরা আন-নিসা ৪:২৯',en:'O believers, do not consume one another\'s wealth unjustly; only trade by mutual consent is allowed.',bn:'হে মুমিনগণ, তোমরা পরস্পরের সম্পদ অন্যায়ভাবে গ্রাস করো না; তবে পারস্পরিক সম্মতিতে ব্যবসা বৈধ।'},
 {a:'وَأَوْفُوا الْكَيْلَ إِذَا كِلْتُمْ وَزِنُوا بِالْقِسْطَاسِ الْمُسْتَقِيمِ',r:'Surah Al-Isra 17:35',rb:'সূরা বনী ইসরাঈল ১৭:৩৫',en:'Give full measure when you measure, and weigh with an even balance.',bn:'মেপে দেওয়ার সময় পূর্ণ মাপে দাও এবং সঠিক দাঁড়িপাল্লায় ওজন করো।'},
 {a:'وَيْلٌ لِّلْمُطَفِّفِينَ',r:'Surah Al-Mutaffifin 83:1',rb:'সূরা আল-মুতাফফিফীন ৮৩:১',en:'Woe to those who give short measure and weight.',bn:'দুর্ভোগ তাদের জন্য, যারা মাপে ও ওজনে কম দেয়।'},
 {a:'وَأَقِيمُوا الْوَزْنَ بِالْقِسْطِ وَلَا تُخْسِرُوا الْمِيزَانَ',r:'Surah Ar-Rahman 55:9',rb:'সূরা আর-রহমান ৫৫:৯',en:'Keep the weight with justice and do not cut the balance short.',bn:'ন্যায়ের সাথে ওজন ঠিক রাখো এবং মাপে কম দিও না।'},
 {a:'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',r:'Surah Ash-Sharh 94:5-6',rb:'সূরা আল-ইনশিরাহ ৯৪:৫-৬',en:'Surely with hardship comes ease. Surely with hardship comes ease.',bn:'নিশ্চয়ই কষ্টের সাথে রয়েছে স্বস্তি। নিশ্চয়ই কষ্টের সাথে রয়েছে স্বস্তি।'},
 {a:'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',r:'Surah At-Talaq 65:3',rb:'সূরা আত-তালাক ৬৫:৩',en:'Whoever puts their trust in Allah, He is enough for them.',bn:'যে আল্লাহর উপর ভরসা করে, তার জন্য তিনিই যথেষ্ট।'},
 {a:'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',r:'Surah Al-Baqarah 2:153',rb:'সূরা আল-বাকারা ২:১৫৩',en:'O believers, seek help through patience and prayer; Allah is with those who are patient.',bn:'হে মুমিনগণ, ধৈর্য ও সালাতের মাধ্যমে সাহায্য চাও; নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।'},
 {a:'يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا تَدَايَنتُم بِدَيْنٍ إِلَىٰ أَجَلٍ مُّسَمًّى فَاكْتُبُوهُ',r:'Surah Al-Baqarah 2:282',rb:'সূরা আল-বাকারা ২:২৮২',en:'O believers, when you take on a debt for a fixed term, write it down.',bn:'হে মুমিনগণ, যখন তোমরা নির্দিষ্ট মেয়াদে ঋণের লেনদেন করো, তখন তা লিখে রাখো।'},
 {a:'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',r:'Surah Ibrahim 14:7',rb:'সূরা ইবরাহীম ১৪:৭',en:'If you are grateful, I will surely increase you.',bn:'যদি তোমরা কৃতজ্ঞ হও, আমি অবশ্যই তোমাদের আরও বাড়িয়ে দেব।'},
 {a:'فَإِذَا قُضِيَتِ الصَّلَاةُ فَانتَشِرُوا فِي الْأَرْضِ وَابْتَغُوا مِن فَضْلِ اللَّهِ',r:'Surah Al-Jumu\'ah 62:10',rb:'সূরা আল-জুমুআ ৬২:১০',en:'When the prayer is over, spread through the land and seek the bounty of Allah.',bn:'সালাত শেষ হলে তোমরা জমিনে ছড়িয়ে পড়ো এবং আল্লাহর অনুগ্রহ সন্ধান করো।'},
 {a:'وَإِن كَانَ ذُو عُسْرَةٍ فَنَظِرَةٌ إِلَىٰ مَيْسَرَةٍ',r:'Surah Al-Baqarah 2:280',rb:'সূরা আল-বাকারা ২:২৮০',en:'If the debtor is in hardship, give him time until it is easy for him.',bn:'ঋণগ্রহীতা অভাবগ্রস্ত হলে স্বচ্ছলতা আসা পর্যন্ত তাকে সময় দাও।'},
 {a:'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',r:'Surah Ar-Ra\'d 13:28',rb:'সূরা আর-রাদ ১৩:২৮',en:'Truly, in the remembrance of Allah hearts find peace.',bn:'জেনে রাখো, আল্লাহর স্মরণেই অন্তর প্রশান্ত হয়।'},
 {a:'إِنَّ اللَّهَ يَأْمُرُكُمْ أَن تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا',r:'Surah An-Nisa 4:58',rb:'সূরা আন-নিসা ৪:৫৮',en:'Allah commands you to return trusts to those they belong to.',bn:'আল্লাহ তোমাদের আদেশ দেন আমানত তার প্রাপকের কাছে ফিরিয়ে দিতে।'},
 {a:'وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ',r:'Surah An-Najm 53:39',rb:'সূরা আন-নাজম ৫৩:৩৯',en:'A person gets nothing but what they strive for.',bn:'মানুষ তা-ই পায়, যার জন্য সে চেষ্টা করে।'}];
function quranWidget(){
  let i=Math.floor(Date.now()/864e5)%QURAN.length;const box=h('div',{class:'quran'});
  const draw=()=>{const q=QURAN[i];box.innerHTML='';box.append(
    h('button',{type:'button',class:'nav-b l',title:'Previous',onclick:()=>{i=(i-1+QURAN.length)%QURAN.length;draw()}},'‹'),
    h('button',{type:'button',class:'nav-b r',title:'Next',onclick:()=>{i=(i+1)%QURAN.length;draw()}},'›'),
    h('div',{class:'bis'},t('Verse of the Day')),h('div',{class:'ar'},q.a),h('div',{class:'orn'},'۞'),
    h('div',{class:'mean'},'“'+q.en+'”'),h('div',{class:'mean bn'},'“'+q.bn+'”'),
    h('div',{class:'ref'},h('span',{class:'pill'},'📖 '+q.r+'  •  '+q.rb)),h('small',{class:'note'},t('Meaning given in brief, simple words.')))};
  draw();return box;
}

/* ===== LOGIN ===== */
function renderLogin(){
  const u=h('input',{class:'inp',autocomplete:'username',placeholder:t('Username')});const p=h('input',{class:'inp',type:'password',autocomplete:'current-password',placeholder:t('Password')});
  let busy=false;
  const submit=async()=>{if(busy)return;const un=u.value.trim(),pw=p.value;if(!un||!pw){toast(t('Enter username and password'),'err');return}
    busy=true;const sb=$('.login-box [data-submit]');if(sb){sb.disabled=true;sb.textContent='⟳ '+t('Signing in…')}
    let r={mode:'local'};try{if(typeof srvLogin==='function')r=await srvLogin(un,pw)}finally{busy=false;if(sb){sb.disabled=false;sb.textContent=t('Sign in')}}
    if(r.error){toast(r.error,'err');p.select();return}
    let usr=r.user;
    if(r.mode!=='server'){usr=DB.users.find(x=>x.username.toLowerCase()===un.toLowerCase()&&x.active!==false);
      const ok=usr&&((usr.pwLocal&&usr.pwLocal===pwHash(usr.username,pw))||(usr.pw&&usr.pw===pwHash(usr.username,pw)));
      if(!ok){toast(r.mode==='offline'?t('No internet. This user can sign in offline only after signing in once on this computer with internet.'):t('Wrong username or password'),'err');p.select();return}}
    ME=usr;try{sessionStorage.setItem('mfe_user',usr.id)}catch(e){}logAct('Logged in'+(r.mode==='offline'?' (offline)':''));renderApp();
    if(r.mode==='server')srvAfterLogin(r.first);else if(r.mode==='offline'){toast(t('No internet — working offline. Data will sync when internet returns.'));if(typeof srvBoot==='function'){RELOGIN={u:un,p:pw};srvBoot();srvStartLoop();setCState('offline')}}};
  p.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();submit()}});
  /* username: type to search existing users, pick with click or arrow keys + Enter */
  const ulist=h('div',{class:'ulist',style:{display:'none'}});let uitems=[],uidx=0;
  let SRVN=[];try{SRVN=JSON.parse(localStorage.getItem('mfe_login_names')||'[]')}catch(e){}
  if(typeof rpc==='function'&&typeof SERVER_ON!=='undefined'&&SERVER_ON&&typeof SRV!=='undefined'&&SRV.url)rpc('app_login_names',{},12000).then(r=>{if(Array.isArray(r)){SRVN=r;try{localStorage.setItem('mfe_login_names',JSON.stringify(r))}catch(e){}if(document.activeElement===u)drawU()}}).catch(()=>{});
  const allUsers=()=>{const M={};(DB.users||[]).filter(x=>x.active!==false&&x.username).forEach(x=>M[x.username.toLowerCase()]=x);
    SRVN.forEach(x=>{const k=String(x.u||'').toLowerCase();if(k&&!M[k])M[k]={username:x.u,name:x.n,role:x.r}});
    return Object.values(M)}
  const allUsers0=()=>allUsers().sort((a,b)=>(b.role==='admin')-(a.role==='admin')||a.username.localeCompare(b.username,undefined,{numeric:true}));
  const pickU=x=>{u.value=x.username;ulist.style.display='none';p.focus()};
  const drawU=()=>{const q=u.value.trim().toLowerCase();uitems=allUsers0().filter(x=>!q||x.username.toLowerCase().includes(q)||String(x.name||'').toLowerCase().includes(q));
    if(uidx>=uitems.length)uidx=0;ulist.innerHTML='';
    if(!uitems.length||(uitems.length===1&&uitems[0].username.toLowerCase()===q)){ulist.style.display='none';return}
    uitems.forEach((x,i)=>ulist.append(h('div',{class:'uopt'+(i===uidx?' on':''),onmousedown:e=>{e.preventDefault();pickU(x)}},h('b',null,x.username),x.name&&x.name!==x.username?h('span',null,' — '+x.name):null,x.role==='admin'?h('small',null,t('Admin')):null)));
    ulist.style.display='block';const on=ulist.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'})};
  u.addEventListener('focus',()=>{uidx=0;drawU()});u.addEventListener('input',()=>{uidx=0;drawU()});u.addEventListener('blur',()=>setTimeout(()=>ulist.style.display='none',120));
  u.addEventListener('keydown',e=>{const open=ulist.style.display!=='none'&&uitems.length;
    if(e.key==='ArrowDown'&&open){e.preventDefault();uidx=(uidx+1)%uitems.length;drawU()}
    else if(e.key==='ArrowUp'&&open){e.preventDefault();uidx=(uidx-1+uitems.length)%uitems.length;drawU()}
    else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(open)pickU(uitems[uidx]);else p.focus()}
    else if(e.key==='Escape'){ulist.style.display='none'}});
  const S=DB.settings;
  $('#root').append(h('div',{class:'login'},
    h('div',{class:'login-l'},h('div',null,S.invoice.logo?h('img',{src:S.invoice.logo,style:{width:'96px',height:'96px',marginBottom:'10px',filter:'drop-shadow(0 6px 18px rgba(0,0,0,.35))'},alt:''}):null,h('div',{style:{opacity:.7,fontSize:'13px',letterSpacing:'1px'}},t('Distribution Management System')),h('h1',null,S.bizName),h('div',{style:{fontSize:'20px',marginTop:'6px'}},S.bizNameBn),h('div',{style:{opacity:.85,marginTop:'8px'}},S.tagline),h('div',{style:{opacity:.85}},t('Proprietor')+': '+S.proprietor+' • '+S.proprietorBn)),quranWidget(),h('div',{style:{fontSize:'12px',opacity:.6}},'Software by '+S.developer)),
    h('div',{class:'login-r'},h('div',{class:'login-box page',style:{padding:0}},h('h2',null,t('Sign in')),h('p',{class:'mut'},t('Enter your username and password to continue.')),h('label',{class:'fld'},h('span',null,t('Username')),h('div',{class:'uwrap'},u,ulist)),h('label',{class:'fld'},h('span',null,t('Password')),p),
      btn(t('Sign in'),submit,'pri',{style:'width:100%;padding:10px','data-submit':1}),
      h('div',{class:'pa',style:{marginTop:'14px',justifyContent:'space-between'}},btn(isBn()?'English':'বাংলা',()=>{DB.settings.lang=isBn()?'en':'bn';save();renderApp()},'sm'),btn(S.theme==='dark'?'☀ '+t('Light'):'🌙 '+t('Dark'),()=>{S.theme=S.theme==='dark'?'light':'dark';save();renderApp()},'sm'))))));
  setTimeout(()=>u.focus(),50);
}

/* ===== AUDIT HELPERS ===== */
const COLL_L={vouchers:'Invoices / Vouchers',payments:'Collection & Payment',expenses:'Expenses',products:'Products',parties:'Parties',adjustments:'Stock Adjustment',transfers:'Fund Transfer',loans:'Loans',loanPays:'Loan Payments',dps:'DPS & Fixed Deposits',sideTxns:'Side Business Transactions',sideItems:'Side Business Items',sideBiz:'Side Business',staff:'Staff',users:'Users',accounts:'Accounts',heads:'Expense Heads',categories:'Categories',brands:'Brands',sizes:'Sizes',units:'Units',outlets:'Outlets',salary:'Salary Sheet',commAdj:'Commission Adjustment',settings:'Settings',bulk:'Bulk Clear'};
function recLabel(c,r){if(!r)return'';try{switch(c){
  case'vouchers':return t((KIND[r.kind]||{}).l||'')+' '+r.no+' — '+vParty(r)+' — ৳'+fmt(r.total);
  case'payments':return(r.type==='receive'?t('Received'):t('Paid'))+' '+(r.no||'')+' — '+partyName(r.partyId)+' — ৳'+fmt(r.amount);
  case'expenses':return nm(byId('heads',r.headId))+' — ৳'+fmt(r.amount)+' ('+fd(r.date)+')';
  case'adjustments':return pname(r.pid)+' '+fq(r.qty)+' ('+fd(r.date)+')';
  case'transfers':return t(r.type==='transfer'?'Transfer':r.type==='deposit'?'Deposit':'Withdrawal')+' — ৳'+fmt(r.amount)+' ('+fd(r.date)+')';
  case'dps':return(r.bank||'')+' — '+(r.name||'')+' — ৳'+fmt(r.opening);
  case'loanPays':return((byId('loans',r.loanId)||{}).name||'')+' — ৳'+fmt(num(r.principal)+num(r.profit))+' ('+fd(r.date)+')';
  case'sideTxns':return t(SIDE_T[r.type]||'')+' — '+(nm(byId('sideItems',r.itemId))||'')+' ৳'+fmt(r.itemId?num(r.qty)*num(r.rate):r.amount)+' ('+fd(r.date)+')';
  case'commAdj':return t('Commission')+' — '+partyName(r.partyId)+' ৳'+fmt(r.amount)+' ('+fd(r.date)+')';
  default:return r.name||r.username||r.no||r.id}}catch(e){return r.name||r.no||r.id}}
const HIDE_F=new Set(['id','createdAt','updatedAt','updatedBy','editCount','editedBy','editedAt','pw','logo']);
function fieldVal(k,v){if(v==null||v==='')return'';try{
  if(k==='items'&&Array.isArray(v))return v.map(i=>pname(i.pid)+' × '+fq(i.qty)+' @ '+fmt(i.rate)).join(';  ');
  if(k==='partyId')return partyName(v)||v;if(['acc','from','to'].includes(k))return accName(v)||v;if(k==='headId')return nm(byId('heads',v))||v;if(k==='pid')return pname(v);
  if(k==='catId')return nm(byId('categories',v))||v;if(k==='brandId')return nm(byId('brands',v))||v;if(k==='sizeId')return nm(byId('sizes',v))||v;if(k==='unit')return unitName(v)||v;if(k==='itemId')return nm(byId('sideItems',v))||v;if(k==='loanId')return(byId('loans',v)||{}).name||v;
  if(typeof v==='boolean')return v?'✓':'✗';if(typeof v==='object')return JSON.stringify(v).slice(0,400);return String(v)}catch(e){return String(v)}}
function diffRows(a,b){const keys=[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>!HIDE_F.has(k));return keys.map(k=>({k,o:fieldVal(k,(a||{})[k]),n:fieldVal(k,(b||{})[k])})).filter(r=>r.o!==r.n)}
function showHistEntry(x){const D=diffRows(x.before,x.after);
  modal(t('Edit Details')+' — '+x.label,h('div',null,h('p',{class:'hint'},'✏ '+t('Edited by')+' '+x.by+' • '+new Date(x.at).toLocaleString()+' • '+t(COLL_L[x.coll]||x.coll)),
    tbl([{l:'Field',k:'k'},{l:'Before (old)',k:'o',cls:'neg'},{l:'After (new)',k:'n',cls:'pos'}],D,{empty:t('No visible field changed')})),[],{wide:true,outside:true})}
function showRecHistory(coll,rid){const H=DB.history.filter(x=>x.coll===coll&&x.rid===rid);const cur=(DB[coll]||[]).find(x=>x.id===rid);
  const box=h('div');if(cur)box.append(h('p',{class:'hint'},t('Created by')+' '+(cur.createdBy||'-')+(cur.createdAt?' • '+new Date(cur.createdAt).toLocaleString():'')+' • '+t('Times edited')+': '+dg(H.length)));
  if(!H.length)box.append(h('div',{class:'card empty'},t('This entry has never been edited.')));
  H.forEach((x,i)=>{const D=diffRows(x.before,x.after);box.append(h('div',{class:'card'},h('div',{class:'pa',style:{justifyContent:'space-between'}},h('b',null,t('Version')+' '+dg(H.length-i)+' — '+new Date(x.at).toLocaleString()),h('span',{class:'badge'},'👤 '+x.by)),
    tbl([{l:'Field',k:'k'},{l:'Before (old)',k:'o',cls:'neg'},{l:'After (new)',k:'n',cls:'pos'}],D,{foot:false,empty:t('No visible field changed')})))});
  modal('🕘 '+t('Edit History')+' — '+recLabel(coll,cur||(H[0]||{}).after),box,[],{wide:true,outside:true})}
function showRecDetail(coll,rec,title){const rows=Object.keys(rec||{}).filter(k=>!HIDE_F.has(k)).map(k=>({k,v:fieldVal(k,rec[k])})).filter(r=>r.v!=='');
  const extra=coll==='vouchers'&&rec.items?h('div',{class:'inv-prev',style:{marginTop:'12px'}},h('div',{html:invoiceHTML(rec)})):null;
  modal(title||recLabel(coll,rec),h('div',null,tbl([{l:'Field',k:'k'},{l:'Value',k:'v'}],rows,{foot:false}),extra),[],{wide:true,outside:true})}
function restoreTrash(x){
  if(x.coll==='bulk'){let n=0;for(const c in x.rec){if(!Array.isArray(DB[c]))continue;for(const r of x.rec[c]){if(!DB[c].some(y=>y.id===r.id)){DB[c].push(r);n++}}}if(x.rec.salary)DB.salary={...x.rec.salary,...DB.salary};DB.trash=DB.trash.filter(y=>y.id!==x.id);save();logAct('Restored bulk data ('+n+' records)');toast(t('Restored')+': '+dg(n));return true}
  if(x.coll==='parties'||x.coll==='products'){} 
  if(!Array.isArray(DB[x.coll])){toast(t('Cannot restore this item'),'err');return false}
  if(DB[x.coll].some(y=>y.id===x.rec.id)){toast(t('This record already exists'),'err');return false}
  if(x.coll==='vouchers'&&DB.vouchers.some(v=>v.kind===x.rec.kind&&v.no===x.rec.no))toast(t('Note: another entry now uses the same number')+' ('+x.rec.no+')','err');
  DB[x.coll].push(x.rec);if(typeof decideUndo==='function')decideUndo(x.coll,x.rec);DB.trash=DB.trash.filter(y=>y.id!==x.id);save();logAct('Restored '+(COLL_L[x.coll]||x.coll)+': '+x.label);toast(t('Restored successfully'));return true}

/* ===== PURCHASE COMMISSION ===== */
function commStatus(range){const m={};const g=id=>m[id]=m[id]||{pid:id,now:0,later:0,adjusted:0,cash:0};
  for(const v of DB.vouchers){if(v.kind!=='purchase'||!num(v.commission)||(range&&!inR(v.date,range)))continue;const x=g(v.partyId);if(v.commMode==='later')x.later+=num(v.commission);else x.now+=num(v.commission)}
  for(const y of DB.commAdj){if(range&&!inR(y.date,range))continue;const x=g(y.partyId);if(y.mode==='cash')x.cash+=num(y.amount);else x.adjusted+=num(y.amount)}
  return Object.values(m).map(x=>({...x,name:partyName(x.pid),total:x.now+x.later,pending:r2(x.later-x.adjusted-x.cash)}))}
function commPendingOf(pid){const s=commStatus().find(x=>x.pid===pid);return s?s.pending:0}

/* ===== BANGLA FONT ===== */
const BN_FONTS=[['SutonnyOMJ','SutonnyOMJ (Sutonny Unicode)'],['SolaimanLipi','SolaimanLipi'],['Nikosh','Nikosh'],['Kalpurush','Kalpurush'],['Siyam Rupali','Siyam Rupali'],['Hind Siliguri','Hind Siliguri'],['Noto Sans Bengali','Noto Sans Bengali'],['Nirmala UI','Nirmala UI (Windows)'],['custom','Other (type name)']];
function applyBnFont(){const S=DB.settings;const f=S.bnFont==='custom'?(S.bnFontCustom||'SutonnyOMJ'):(S.bnFont||'SutonnyOMJ');
  const locals=[f,f.replace(/\s+/g,''),f==='SutonnyOMJ'?'Sutonny OMJ':null].filter(Boolean).map(x=>`local("${x.replace(/"/g,'')}")`).join(',');
  const sc=Math.max(80,Math.min(140,num(S.bnFontScale)||100));
  const css=`@font-face{font-family:"MFE Bangla";src:${locals}${S.bnFontData?`,url(${S.bnFontData})`:''};unicode-range:U+0980-09FF,U+200C-200D,U+25CC,U+09E6-09EF;size-adjust:${sc}%}`;
  const el=document.getElementById('fontStyle');if(el)el.textContent=css}

/* ===== BANGLA PRODUCT NAMES ===== */
const BN_PHRASE=[['Bashundhara Multi Steel','বসুন্ধরা মাল্টি স্টিল'],['SSRM (Seema Steel)','এসএসআরএম (সীমা স্টিল)'],['RSRM (Ratanpur Steel)','আরএসআরএম (রতনপুর স্টিল)'],['GPH Ispat','জিপিএইচ ইস্পাত'],['Anwar Ispat','আনোয়ার ইস্পাত'],['Rahim Steel','রহিম স্টিল'],['Baizid Steel','বায়েজিদ স্টিল'],['Meghna Steel','মেঘনা স্টিল'],['KDS Steel','কেডিএস স্টিল'],
 ['BSRM','বিএসআরএম'],['KSRM','কেএসআরএম'],['AKS','একেএস'],['SSRM','এসএসআরএম'],['RSRM','আরএসআরএম'],['Centura Epoxy Coated','সেঞ্চুরা ইপক্সি কোটেড'],['Maxima Grade 80','ম্যাক্সিমা গ্রেড ৮০'],['Premium','প্রিমিয়াম'],['Xtreme','এক্সট্রিম'],['Quantum','কোয়ান্টাম'],['TMT','টিএমটি'],['Rod','রড'],
 ['MS Plain Round Bar','এমএস প্লেইন রাউন্ড বার'],['MS Square Bar','এমএস স্কয়ার বার'],['MS Flat Bar','এমএস ফ্ল্যাট বার'],['MS Angle','এমএস অ্যাঙ্গেল'],['MS Channel','এমএস চ্যানেল'],
 ['MS Chequered Plate','এমএস চেকার্ড প্লেট'],['MS Sheet (Plain)','এমএস শিট (প্লেইন)'],['GP Sheet (Galvanized Plain)','জিপি শিট (গ্যালভানাইজড)'],['HR Coil Sheet','এইচআর কয়েল শিট'],['CR Sheet (Cold Rolled)','সিআর শিট (কোল্ড রোলড)'],['Color Coated CI Sheet','কালার ঢেউ টিন'],['CI Sheet (Dheu Tin)','ঢেউ টিন'],['Plain Tin (Flat)','প্লেইন টিন'],['Ridge Tin','রিজ টিন'],
 ['Binding Wire (GI)','জিআই বাইন্ডিং তার'],['Binding Wire (Black)','কালো বাইন্ডিং তার'],['Filling (Bhiti) Sand','ভিটি বালু'],['Sylhet Sand','সিলেট বালু'],['Local Sand','লোকাল বালু'],['Sand','বালু'],['Brick Chips (Khoa)','ইটের খোয়া'],['Stone Chips','পাথর চিপস'],['Shingles','সিঙ্গেল পাথর'],
 ['Brick 1st Class','১ম শ্রেণির ইট'],['Brick 2nd Class','২য় শ্রেণির ইট'],['Brick Picket','পিকেট ইট'],['Auto Brick','অটো ইট'],['1st Class','১ম শ্রেণি'],['Brick','ইট'],
 ['King Brand','কিং ব্র্যান্ড'],['Seven Rings','সেভেন রিংস'],['Camel Brand','ক্যামেল ব্র্যান্ড'],['Supercrete','সুপারক্রিট'],['Confidence','কনফিডেন্স'],['Bashundhara','বসুন্ধরা'],['Premier','প্রিমিয়ার'],['Diamond','ডায়মন্ড'],['Holcim','হোলসিম'],['Fresh','ফ্রেশ'],['Crown','ক্রাউন'],['Shah','শাহ'],['Asha','আশা'],['Akij','আকিজ'],['Scan','স্ক্যান'],['Ruby','রুবি'],['Aman','আমান'],['Royal','রয়্যাল'],['Anwar','আনোয়ার'],['Tiger','টাইগার'],['Mir','মীর'],['Bir','বীর'],['Local','লোকাল'],
 ['Cement','সিমেন্ট'],['PCC','পিসিসি'],['OPC','ওপিসি'],['kg Bag','কেজি ব্যাগ'],['Bag','ব্যাগ'],['Standard','স্ট্যান্ডার্ড'],['Steel','স্টিল'],['Ispat','ইস্পাত']];
function toBnName(s){if(!s)return'';let o=String(s);for(const [a,b] of BN_PHRASE)o=o.split(a).join(b);
  o=o.replace(/(\d+(?:\.\d+)?(?:\/\d+)?(?:x\d+(?:\.\d+)?)*)\s*(mm|ft|inch)\b/g,(m,n,u)=>dg(n,true)+' '+({mm:'মিমি',ft:'ফুট',inch:'ইঞ্চি'}[u]));
  o=o.replace(/(^|\s)(\d+(?:\.\d+)?)(?=\s+কেজি|\s*$)/g,(m,sp,n)=>sp+dg(n,true));return o}
function bnNamesMigrate(force){if(DB.settings.bnNamesV1&&!force)return 0;let n=0;
  for(const b of DB.brands)if(!b.nameBn){const x=toBnName(b.name);if(x!==b.name){b.nameBn=x;n++}}
  for(const s of DB.sizes)if(!s.nameBn){const x=toBnName(s.name);if(x!==s.name){s.nameBn=x;n++}}
  for(const p of DB.products)if(!p.nameBn){let x=toBnName(p.name);if(p.catId==='c_rod'&&!x.includes('রড'))x+=' রড';if(x!==p.name){p.nameBn=x;n++}}
  DB.settings.bnNamesV1=true;save();return n}
