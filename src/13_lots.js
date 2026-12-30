/* ===== RAW-MATERIALS STOCK BUSINESS: lots with their own stock, bills, profit and fund trace ===== */
let VOUCHER_LOT=null;
const lots=()=>DB.outlets.filter(o=>o.kind==='lot');
const lotOpen=o=>o&&o.status!=='closed';
function lotCfg(){return{coll:'outlets',title:'Stock Lot',mod:'side',wide:true,fields:[{k:'name',l:'Lot / Business Name',req:1,ph:'e.g. BSRM 60-grade Lot Jan-2027, Cement Stock Dec-2026'},{k:'nameBn',l:'Name (Bangla)'},{k:'startDate',l:'Start Date',type:'date'},{k:'acc',l:'Main Fund Account',type:'combo',items:accItems},{k:'address',l:'Godown / Place'},{k:'note',l:'Note',span:1}],defaults:()=>({kind:'lot',status:'active',startDate:today(),acc:defAcc()})}}
function lotCalc(o){const V=DB.vouchers.filter(v=>v.outletId===o.id);const S=k=>V.filter(v=>v.kind===k);
  const buy=sum(S('purchase'),v=>v.total)-sum(S('pret'),v=>v.total),sell=sum(S('sale'),v=>v.total)-sum(S('sret'),v=>v.total);
  const paidOut=sum(S('purchase'),v=>v.paid)-sum(S('pret'),v=>v.paid),recvIn=sum(S('sale'),v=>v.paid)-sum(S('sret'),v=>v.paid);
  const q={},a={};for(const v of S('purchase'))for(const it of v.items||[]){q[it.pid]=(q[it.pid]||0)+num(it.qty);a[it.pid]=(a[it.pid]||0)+num(it.amount)}
  const sm=stockMap(null,o.id);const stock=Object.keys(sm).filter(pid=>Math.abs(sm[pid])>0.0005).map(pid=>{const avg=q[pid]?a[pid]/q[pid]:num((byId('products',pid)||{}).purchasePrice);return{pid,qty:r2(sm[pid]),avg,value:r2(sm[pid]*avg)}});
  const stockVal=sum(stock,x=>x.value);const E=DB.expenses.filter(e=>e.outletId===o.id&&e.lotExp);const exp=sum(E,e=>e.amount);
  const P=DB.payments.filter(p=>p.lotId===o.id);const PR=P.filter(p=>p.type==='receive'),PP=P.filter(p=>p.type==='pay');
  const recv2=sum(PR,p=>p.amount),dR=sum(PR,p=>p.discount),paid2=sum(PP,p=>p.amount),dP=sum(PP,p=>p.discount);
  const pO=paidOut+paid2,rI=recvIn+recv2;
  return{V,P,buy:r2(buy),sell:r2(sell),paidOut:r2(pO),recvIn:r2(rI),payDue:r2(buy-pO-dP),recDue:r2(sell-rI-dR),stock,stockVal:r2(stockVal),exp:r2(exp),E,profit:r2(sell-buy+stockVal-exp-dR+dP),cashIn:r2(pO+exp-rI)}}
function lotParties(o,c){c=c||lotCalc(o);const M={};const g=id=>M[id]||(M[id]={id,sold:0,recv:0,bought:0,paid:0,n:0});
  for(const v of c.V){if(!v.partyId)continue;const x=g(v.partyId);x.n++;const sg=(v.kind==='sret'||v.kind==='pret')?-1:1;
    if(v.kind==='sale'||v.kind==='sret'){x.sold+=sg*num(v.total);x.recv+=sg*num(v.paid)}else{x.bought+=sg*num(v.total);x.paid+=sg*num(v.paid)}}
  for(const p of c.P){const x=g(p.partyId);x.n++;if(p.type==='receive')x.recv+=num(p.amount)+num(p.discount);else x.paid+=num(p.amount)+num(p.discount)}
  return Object.values(M).map(x=>({...x,p:byId('parties',x.id),bal:r2((x.sold-x.recv)-(x.bought-x.paid))})).sort((a,b)=>Math.abs(b.bal)-Math.abs(a.bal))}
function lotTrace(o){const c=lotCalc(o);const R=[];
  for(const v of c.V){const K=KIND[v.kind];const out=(v.kind==='purchase'||v.kind==='sret')?num(v.paid):0,back=(v.kind==='sale'||v.kind==='pret')?num(v.paid):0;
    R.push({date:v.date,at:v.createdAt||'',what:t(K.l)+' '+v.no+' — '+vParty(v)+' ('+t('bill')+' '+fmt(v.total)+')',acc:v.acc,out,back,v})}
  for(const e of c.E)R.push({date:e.date,at:e.createdAt||'',what:t('Expense')+' — '+nm(byId('heads',e.headId))+(e.note?' • '+e.note:''),acc:e.acc,out:num(e.amount)>0?num(e.amount):0,back:num(e.amount)<0?-num(e.amount):0});
  for(const p of c.P)R.push({date:p.date,at:p.createdAt||'',what:(p.type==='receive'?t('Received'):t('Paid'))+' '+p.no+' — '+partyName(p.partyId),acc:p.acc,out:p.type==='pay'?num(p.amount):0,back:p.type==='receive'?num(p.amount):0});
  R.sort((x,y)=>(x.date+x.at)<(y.date+y.at)?-1:1);let run=0;for(const r of R){run=r2(run+r.out-r.back);r.run=run}return R}
function lotGo(o,kind){VOUCHER_LOT=o.id;go('voucher/'+kind)}
function lotExpModal(o,done){const heads=()=>DB.heads.filter(x=>!x.sys&&(x.scope||'outlet')==='outlet').map(x=>({v:x.id,l:nm(x)}));
  const F=buildForm([{k:'date',l:'Date',type:'date',req:1},{k:'headId',l:'Expense Head',type:'combo',items:heads,req:1,onAdd:headAdder('outlet'),addLabel:'Add new head'},{k:'amount',l:'Amount',type:'number',req:1},{k:'acc',l:'Paid from Fund',type:'combo',items:accItems,req:1},{k:'note',l:'Note',span:1}],{date:today(),acc:o.acc||defAcc()});
  const m=modal('💸 '+t('Lot Expense')+' — '+nm(o),h('div',null,h('p',{class:'hint'},t('e.g. godown rent, unloading, transport for this lot. It is counted in this lot\'s profit.')),F.el),[btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),()=>{const x=F.get();if(!x)return;upsert('expenses',{id:uid(),...x,amount:num(x.amount),scope:'outlet',outletId:o.id,lotExp:true,note:x.note||nm(o),createdAt:new Date().toISOString(),createdBy:ME.username});logAct('Lot expense '+nm(o)+' '+fmt(x.amount));toast(t('Saved successfully'));m.close();done&&done()},'pri',{'data-submit':1})])}
function lotCloseModal(o,done){const c=lotCalc(o);const fD=h('input',{type:'date',class:'inp',value:today()}),fN=h('textarea',{class:'inp',rows:2,placeholder:t('e.g. all rod sold, profit taken')});
  const m=modal('🔒 '+t('Close Stock Lot')+' — '+nm(o),h('div',null,lotKpis(c),c.stock.length?h('p',{class:'neg b'},'⚠ '+t('This lot still has stock')+': '+c.stock.map(x=>pname(x.pid)+' '+fq(x.qty)+' '+unitName((byId('products',x.pid)||{}).unit)).join(', ')+'. '+t('Sell or move it first, or close anyway.')):null,(c.payDue>0.5||c.recDue>0.5)?h('p',{class:'hint'},t('Unpaid on lot bills')+': '+t('receivable')+' '+tk(c.recDue)+' • '+t('payable')+' '+tk(c.payDue)):null,
    h('label',{class:'fld'},h('span',null,t('Closing Date')),fD),h('label',{class:'fld'},h('span',null,t('Closing Note')),fN),h('p',{class:'hint'},t('A closed lot keeps all its bills and history and can be reopened at any time. New bills cannot be made in a closed lot.'))),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn('🔒 '+t('Close Lot'),()=>{upsert('outlets',{...o,status:'closed',closedOn:fD.value||today(),closeNote:fN.value.trim(),closeSummary:{buy:c.buy,sell:c.sell,stockVal:c.stockVal,exp:c.exp,profit:c.profit}});logAct('Closed stock lot '+nm(o)+' — profit '+fmt(c.profit));toast(t('Lot closed'));m.close();renderApp();done&&done()},'danger',{'data-submit':1})])}
function lotReopen(o,done){upsert('outlets',{...o,status:'active',reopenedOn:today()});logAct('Reopened stock lot '+nm(o));toast(t('Lot reopened'));renderApp();done&&done()}
function lotNewModal(cb){editModal(lotCfg(),null,r=>{logAct('New stock lot '+r.name);renderApp();cb?cb(r):go('lot/'+r.id)})}
function pickLot(cb,title){const open=lots().filter(lotOpen);
  if(!open.length){toast(t('Start a stock lot first'),'warn');lotNewModal(r=>cb(r));return}
  if(open.length===1){cb(open[0]);return}
  const m=modal('📦 '+t(title||'Which stock lot?'),h('div',{class:'lot-pick'},open.map(o=>{const c=lotCalc(o);return h('button',{type:'button',class:'qa',onclick:()=>{m.close();cb(o)}},h('span',{class:'qa-ic'},'📦'),h('span',{class:'qa-t'},h('b',null,nm(o)),h('small',null,t('Stock left (cost)')+' '+tk(c.stockVal)+' • '+t('Profit')+' '+tk(c.profit))))})),[btn(t('Cancel'),()=>m.close(),'ghost')])}
function lotPartyNew(done){editModal({...partyCfg('both'),title:'Party (Buyer / Supplier)',defaults:()=>({type:'both',openingType:'dr'})},null,r=>{logAct('New party '+r.name);toast(t('Saved successfully'));done&&done(r)})}
function lotPay(o,type,party){payForm(null,type,()=>route(),{lot:o.id,party,acc:o.acc||defAcc()})}
function lotTiles(o){const q=(ic,l,sub,cls,fn)=>h('button',{type:'button',class:'qa '+cls,onclick:()=>fn()},h('span',{class:'qa-ic'},ic),h('span',{class:'qa-t'},h('b',null,t(l)),h('small',null,t(sub))));
  const P=f=>o?()=>f(o):()=>pickLot(f);const L=[];
  if(can('purchases',2))L.push(q('📥','Buy','Purchase into lot','q2',P(x=>lotGo(x,'purchase'))));
  if(can('sales',2))L.push(q('🧾','Sell','Sale from lot','q1',P(x=>lotGo(x,'sale'))));
  if(can('payments',2)){L.push(q('💰','Receive Payment','From buyer, for this lot','q3',P(x=>lotPay(x,'receive'))));L.push(q('📤','Pay Supplier','To supplier, for this lot','q2',P(x=>lotPay(x,'pay'))))}
  L.push(q('💸','Lot Expense','Rent, unloading, transport','q4',P(x=>lotExpModal(x,()=>route()))));
  if(can('sales',2))L.push(q('↩️','Sales Return','Buyer returned goods','q5',P(x=>lotGo(x,'sret'))));
  if(can('purchases',2))L.push(q('↪️','Purchase Return','Goods sent back to supplier','q5',P(x=>lotGo(x,'pret'))));
  if(can('parties',2))L.push(q('👥','Add Party','Buyer, supplier or both','q3',()=>lotPartyNew(()=>route())));
  if(can('parties',1)){L.push(q('🧑‍🤝‍🧑','Customers','Buyers list & ledger','',()=>go('parties/customer')));L.push(q('🚚','Suppliers','Suppliers list & ledger','',()=>go('parties/supplier')))}
  if(!o)L.unshift(q('➕','New Stock Lot','Start a new lot','q5',()=>lotNewModal()));
  return h('div',{class:'qas lot-qas'},L)}
function lotPartyTbl(box,rows,o){box.append(h('p',{class:'hint'},t('Buyers and suppliers in this lot. Green: they owe you. Red: you owe them.')),tbl([{l:'Party',v:r=>r.p?nm(r.p):r.id},{l:'Type',v:r=>t(r.p?.type==='both'?'Both':r.p?.type==='supplier'?'Supplier':'Customer')},{l:'Mobile',v:r=>r.p?.phone||''},
  {l:'Sold to',k:'sold',t:'money',tot:1},{l:'Received',k:'recv',t:'money',tot:1},{l:'Bought from',k:'bought',t:'money',tot:1},{l:'Paid',k:'paid',t:'money',tot:1},
  {l:'Balance (this lot)',v:r=>balTxt(r.bal),cls:r=>r.bal>0.5?'pos b':r.bal<-0.5?'neg b':'b'},
  {l:'Actions',f:r=>h('div',{class:'acts'},o&&lotOpen(o)&&can('payments',2)&&r.bal>0.5?btn('💰 '+t('Receive'),()=>lotPay(o,'receive',r.id),'sm act a-pay'):null,o&&lotOpen(o)&&can('payments',2)&&r.bal<-0.5?btn('📤 '+t('Pay'),()=>lotPay(o,'pay',r.id),'sm act a-del'):null,btn('📒 '+t('Ledger'),()=>openReport(r.p?.type==='supplier'?'suppLedger':'custLedger',{party:r.id}),'sm act a-view'))}],rows,{empty:t('No party in this lot yet')}))}
function lotPayTbl(box,P){box.append(tbl([{l:'Date',k:'date',t:'date'},{l:'No',k:'no'},{l:'Lot',v:r=>nm(byId('outlets',r.lotId)||{name:''})},{l:'Party',v:r=>partyName(r.partyId)},{l:'Fund',v:r=>accName(r.acc)},{l:'Received',v:r=>r.type==='receive'?r.amount:0,t:'money',tot:1},{l:'Paid',v:r=>r.type==='pay'?r.amount:0,t:'money',tot:1},{l:'Note',k:'note',cls:'mut'},
  {l:'Actions',f:r=>h('div',{class:'acts'},btn('🖨',()=>previewReceipt(r),'sm ghost'),can('payments',3)?btn('✏️ '+t('Edit'),()=>payForm(r,r.type,()=>route()),'sm act a-edit'):null,can('payments',3)?btn('🗑 '+t('Delete'),async()=>{if(await deleteBox(t('Delete this record?'))){removeRec('payments',r.id);route()}},'sm act a-del'):null)}],[...P].sort((a,b)=>ts(b)<ts(a)?-1:1),{empty:t('No payments in this lot yet')}))}
const lotKpis=c=>h('div',{class:'kpis k4'},h('div',{class:'kpi c3'},h('span',{class:'ic'},'📥'),h('small',null,t('Bought')),h('b',null,tk(c.buy)),h('em',null,t('paid')+' '+tk(c.paidOut))),h('div',{class:'kpi c1'},h('span',{class:'ic'},'🧾'),h('small',null,t('Sold')),h('b',null,tk(c.sell)),h('em',null,t('received')+' '+tk(c.recvIn))),
  h('div',{class:'kpi c4'},h('span',{class:'ic'},'📦'),h('small',null,t('Stock left (cost)')),h('b',null,tk(c.stockVal)),h('em',null,dg(c.stock.length)+' '+t('items'))),h('div',{class:'kpi c2'},h('span',{class:'ic'},'💰'),h('small',null,t('Profit')),h('b',{class:c.profit<0?'neg':'pos'},tk(c.profit)),h('em',null,t('after lot expenses')+' '+tk(c.exp))));
ROUTES.lot=(v,id)=>{if(!guard(v,'side'))return;const o=byId('outlets',id);if(!o){v.append(h('div',{class:'page'},t('Not found')));return}const pg=h('div',{class:'page'});v.append(pg);const W=can('side',2)&&lotOpen(o);const c=lotCalc(o);
  pg.append(pageHead('📦 '+nm(o),can('side',3)?btn('✏️ '+t('Edit'),()=>editModal(lotCfg(),o,()=>{renderApp();route()})):null,
    can('side',2)?(lotOpen(o)?btn('🔒 '+t('Close'),()=>lotCloseModal(o,()=>route())):btn('🔓 '+t('Reopen'),()=>lotReopen(o,()=>route()))):null,btn('📋 '+t('All Lots'),()=>go('stockbiz'))));
  if(!lotOpen(o))pg.append(h('div',{class:'card',style:{borderLeft:'5px solid var(--danger)'}},'🔒 '+t('This lot is closed')+(o.closedOn?' — '+fd(o.closedOn):'')+(o.closeNote?' • '+o.closeNote:'')));
  if(W)pg.append(lotTiles(o));
  pg.append(lotKpis(c),h('div',{class:'kpis k4'},h('div',{class:'kpi c3'},h('small',null,t('Money now in this lot')),h('b',null,tk(c.cashIn)),h('em',null,t('paid out − received'))),h('div',{class:'kpi c1'},h('small',null,t('Receivable on lot sales')),h('b',null,tk(c.recDue))),h('div',{class:'kpi c3'},h('small',null,t('Payable on lot purchases')),h('b',null,tk(c.payDue))),h('div',{class:'kpi c4'},h('small',null,t('Started')),h('b',{style:{fontSize:'16px'}},o.startDate?fd(o.startDate):'—'),h('em',null,accName(o.acc)))));
  const box=h('div');pg.append(tabs([['stock','Stock in this lot'],['bills','Bills'],['parties','Parties'],['pays','Payments'],['trace','Fund Trace'],['exp','Lot Expenses']],k=>{box.innerHTML='';
    if(k==='stock')box.append(tbl([{l:'Product',v:x=>pname(x.pid)},{l:'Qty',v:x=>fq(x.qty)+' '+unitName((byId('products',x.pid)||{}).unit),cls:x=>x.qty<0?'neg b':'b'},{l:'Avg Cost',k:'avg',t:'money'},{l:'Value',k:'value',t:'money',tot:1}],c.stock,{empty:t('No stock in this lot')}));
    else if(k==='bills')searchList(box,{rows:()=>[...c.V].sort((a,b)=>ts(b)<ts(a)?-1:1),cols:[{l:'Date',k:'date',t:'date'},{l:'No',k:'no'},{l:'Type',v:r=>t(KIND[r.kind].l)},{l:'Party',v:r=>vParty(r)},{l:'Total',k:'total',t:'money',tot:1},{l:'Paid',k:'paid',t:'money',tot:1},{l:'Due',v:r=>r2(r.total-r.paid),t:'money',tot:1}],click:r=>previewVoucher(r),text:r=>r.no+' '+vParty(r)});
    else if(k==='parties')lotPartyTbl(box,lotParties(o,c),o);
    else if(k==='pays')lotPayTbl(box,c.P);
    else if(k==='trace')box.append(h('p',{class:'hint'},t('Money paid and received on this lot\'s bills and expenses, with the money still in the lot after each entry.')),tbl([{l:'Date',k:'date',t:'date'},{l:'Details',k:'what'},{l:'Fund Account',v:r=>accName(r.acc)},{l:'Fund Out',k:'out',t:'money',tot:1},{l:'Fund In',k:'back',t:'money',tot:1},{l:'Still in lot',k:'run',t:'money'}],lotTrace(o),{empty:t('No transactions yet'),click:r=>r.v&&previewVoucher(r.v)}));
    else box.append(tbl([{l:'Date',k:'date',t:'date'},{l:'Head',v:r=>nm(byId('heads',r.headId))},{l:'Note',k:'note'},{l:'Fund',v:r=>accName(r.acc)},{l:'Amount',k:'amount',t:'money',tot:1},{l:'Actions',f:r=>can('side',3)?btn('🗑 '+t('Delete'),async()=>{if(await deleteBox(t('Delete this record?'))){removeRec('expenses',r.id);route()}},'sm act a-del'):''}],c.E,{empty:t('No lot expenses')}))}),box)};
ROUTES.stockbiz=v=>{if(!guard(v,'side'))return;const pg=h('div',{class:'page'});v.append(pg);const W=can('side',2);
  pg.append(pageHead('📦 '+t('Stock Business'),W?btn('➕ '+t('New Stock Lot'),()=>lotNewModal(),'pri'):null));
  pg.append(h('p',{class:'hint'},t('Buy rod, cement and other raw materials into a lot, sell from it, and see that lot\'s own stock, profit and money. Close the lot when it is done.')));
  const all=lots().map(o=>({o,c:lotCalc(o)}));const run=all.filter(x=>lotOpen(x.o));
  pg.append(h('div',{class:'kpis k4'},h('div',{class:'kpi c1'},h('span',{class:'ic'},'📦'),h('small',null,t('Running lots')),h('b',null,dg(run.length)),h('em',null,dg(all.length-run.length)+' '+t('closed'))),
    h('div',{class:'kpi c3'},h('span',{class:'ic'},'💸'),h('small',null,t('Money now in lots')),h('b',null,tk(sum(run,x=>x.c.cashIn)))),h('div',{class:'kpi c4'},h('span',{class:'ic'},'🏗'),h('small',null,t('Stock left (cost)')),h('b',null,tk(sum(run,x=>x.c.stockVal)))),
    h('div',{class:'kpi c2'},h('span',{class:'ic'},'💰'),h('small',null,t('Profit (all lots)')),h('b',{class:sum(all,x=>x.c.profit)<0?'neg':'pos'},tk(sum(all,x=>x.c.profit))))));
  if(W)pg.append(lotTiles(null));
  const box=h('div');
  const card=({o,c})=>h('div',{class:'sb-card'+(lotOpen(o)?'':' closed')},h('div',{class:'sb-h',onclick:()=>go('lot/'+o.id)},h('b',null,'📦 '+nm(o)),h('span',{class:'badge '+(lotOpen(o)?'ok':'')},lotOpen(o)?t('Running'):t('Closed')+(o.closedOn?' • '+fd(o.closedOn):''))),
    h('div',{class:'sb-m'},[['Bought',c.buy,'neg'],['Sold',c.sell,'pos'],['Stock left (cost)',c.stockVal,''],['Money in lot',c.cashIn,''],['Lot expenses',c.exp,'neg'],['Profit',c.profit,c.profit<0?'neg':'pos']].map(([l,val,cl])=>h('div',null,h('small',null,t(l)),h('b',{class:cl},tk(val))))),
    h('div',{class:'sb-f mut'},[o.startDate?t('Started')+' '+fd(o.startDate):'',o.address,o.closeNote||o.note].filter(Boolean).join(' • ')),
    h('div',{class:'acts'},btn('📂 '+t('Open'),()=>go('lot/'+o.id),'sm act a-edit'),lotOpen(o)&&W&&can('purchases',2)?btn('📥 '+t('Buy'),()=>lotGo(o,'purchase'),'sm act a-del'):null,lotOpen(o)&&W&&can('sales',2)?btn('🧾 '+t('Sell'),()=>lotGo(o,'sale'),'sm act a-pay'):null,
      W?(lotOpen(o)?btn('🔒 '+t('Close'),()=>lotCloseModal(o,()=>route()),'sm act a-view'):btn('🔓 '+t('Reopen'),()=>lotReopen(o,()=>route()),'sm act a-view')):null,can('side',3)?btn('✏️ '+t('Edit'),()=>editModal(lotCfg(),o,()=>{renderApp();route()}),'sm act a-view'):null));
  pg.append(tabs([['run','Running'],['closed','Closed'],['all','All'],['parties','Parties'],['pays','Payments']],k=>{box.innerHTML='';
    if(k==='parties'){const M={};for(const x of all)for(const r of lotParties(x.o,x.c)){const m=M[r.id]||(M[r.id]={...r,sold:0,recv:0,bought:0,paid:0,bal:0});['sold','recv','bought','paid','bal'].forEach(f=>m[f]=r2(m[f]+r[f]))}lotPartyTbl(box,Object.values(M).sort((a,b)=>Math.abs(b.bal)-Math.abs(a.bal)),null);return}
    if(k==='pays'){lotPayTbl(box,all.flatMap(x=>x.c.P));return}
    const L=all.filter(x=>k==='all'||(k==='run'?lotOpen(x.o):!lotOpen(x.o)));
    box.append(L.length?h('div',{class:'sb-grid'},L.map(card)):h('div',{class:'card empty'},k==='run'?t('No running stock lot. Click ➕ New Stock Lot to start one.'):t('No closed lot yet.')))}),box)};
