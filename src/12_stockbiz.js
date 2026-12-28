/* ===== STOCK BUSINESS HUB: many stock businesses, open / close them, trace their funds ===== */
const sbOpen=b=>b&&b.status!=='closed';
function sbCfg(){return{coll:'sideBiz',title:'Stock Business',mod:'side',fields:[{k:'name',l:'Business Name',req:1,ph:'e.g. Share Business 2027 / Rod Stock Lot-3'},{k:'nameBn',l:'Name (Bangla)'},{k:'acc',l:'Default Fund Account',type:'combo',items:accItems},{k:'startDate',l:'Start Date',type:'date'},{k:'note',l:'Note',span:1}],defaults:()=>({acc:defAcc(),startDate:today(),status:'active'})}}
/* every taka that moved between the shop's funds and this business, oldest first, with the running amount still in the business */
function sbTrace(b){const R=[];const it=id=>nm(byId('sideItems',id));
  for(const s of DB.sideTxns.filter(x=>x.bizId===b.id)){const amt=num(s.qty)*num(s.rate),ch=num(s.charges);let out=0,back=0,what='';
    if(s.type==='buy'){out=amt+ch;what=t('Buy')+' — '+it(s.itemId)+' ('+fq(s.qty)+' × '+fmt(s.rate)+')'}else if(s.type==='sell'){back=amt-ch;what=t('Sell')+' — '+it(s.itemId)+' ('+fq(s.qty)+' × '+fmt(s.rate)+')'}
    else if(s.type==='invest'){out=num(s.amount);what=t('Fund Invested')}else if(s.type==='withdraw'){back=num(s.amount);what=t('Fund Withdrawn')}else if(s.type==='income'){back=num(s.amount);what=t('Dividend / Income')}
    R.push({date:s.date,at:s.createdAt||'',what:what+(s.note?' • '+s.note:''),acc:s.acc,out,back})}
  for(const e of DB.expenses.filter(x=>x.scope===b.id)){const a=num(e.amount);R.push({date:e.date,at:e.createdAt||'',what:t('Expense')+' — '+nm(byId('heads',e.headId))+(e.note?' • '+e.note:''),acc:e.acc,out:a>0?a:0,back:a<0?-a:0})}
  R.sort((a,c)=>(a.date+a.at)<(c.date+c.at)?-1:1);let run=0;for(const r of R){run=r2(run+r.out-r.back);r.run=run}return R}
function sbSum(b){const c=sideCalc(b.id);const tr=sbTrace(b);const out=sum(tr,r=>r.out),back=sum(tr,r=>r.back);const qty=sum(c.items,i=>c.st[i.id].qty);
  return{c,out,back,inBiz:r2(out-back),hold:c.hold,mkt:c.mkt,net:c.net,qty,tr}}
function sbTraceModal(b){const tr=sbTrace(b);
  modal('🔎 '+t('Fund Trace')+' — '+nm(b),h('div',null,h('p',{class:'hint'},t('Every taka that left the shop funds for this business, and every taka that came back, with the amount still in the business after each entry.')),
    tbl([{l:'Date',k:'date',t:'date'},{l:'Details',k:'what'},{l:'Fund Account',v:r=>accName(r.acc)},{l:'Fund Out',k:'out',t:'money',tot:1},{l:'Fund In',k:'back',t:'money',tot:1},{l:'Still in business',k:'run',t:'money'}],tr,{empty:t('No transactions yet')})),
    [btn('📈 '+t('Open business'),()=>{document.querySelectorAll('.ov').forEach(o=>o.remove());go('side/'+b.id)})],{wide:true})}
function sbCloseModal(b,done){const s=sbSum(b);const fD=h('input',{type:'date',class:'inp',value:today()}),fN=h('textarea',{class:'inp',rows:2,placeholder:t('e.g. all shares sold, profit taken')});
  const m=modal('🔒 '+t('Close Stock Business')+' — '+nm(b),h('div',null,
    h('div',{class:'kpis k4'},h('div',{class:'kpi c3'},h('small',null,t('Fund Out')),h('b',null,tk(s.out))),h('div',{class:'kpi c1'},h('small',null,t('Fund In')),h('b',null,tk(s.back))),h('div',{class:'kpi c4'},h('small',null,t('Holding Value (cost)')),h('b',null,tk(s.hold))),h('div',{class:'kpi c2'},h('small',null,t('Net Profit')),h('b',{class:s.net<0?'neg':'pos'},tk(s.net)))),
    s.qty>0.0005?h('p',{class:'neg b'},'⚠ '+t('This business still holds stock')+' ('+fq(s.qty)+'). '+t('Sell it first, or close anyway to keep it as it is.')):null,
    h('label',{class:'fld'},h('span',null,t('Closing Date')),fD),h('label',{class:'fld'},h('span',null,t('Closing Note')),fN),h('p',{class:'hint'},t('A closed business is kept with all its history. It leaves the menu, and you can reopen it at any time.'))),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn('🔒 '+t('Close Business'),()=>{upsert('sideBiz',{...b,status:'closed',closedOn:fD.value||today(),closeNote:fN.value.trim(),closeSummary:{out:s.out,back:s.back,hold:s.hold,net:s.net}});logAct('Closed stock business '+nm(b)+' — net '+fmt(s.net));toast(t('Business closed'));m.close();renderApp();done&&done()},'danger',{'data-submit':1})])}
function sbReopen(b,done){upsert('sideBiz',{...b,status:'active',reopenedOn:today()});logAct('Reopened stock business '+nm(b));toast(t('Business reopened'));renderApp();done&&done()}
ROUTES.stockbiz=v=>{if(!guard(v,'side'))return;const pg=h('div',{class:'page'});v.append(pg);const W=can('side',2);
  pg.append(pageHead('📈 '+t('Stock Business'),W?btn('➕ '+t('New Stock Business'),()=>editModal(sbCfg(),null,r=>{logAct('New stock business '+r.name);renderApp();go('side/'+r.id)}),'pri'):null));
  const all=DB.sideBiz.map(b=>({b,s:sbSum(b)}));const run=all.filter(x=>sbOpen(x.b));
  pg.append(h('div',{class:'kpis k4'},h('div',{class:'kpi c1'},h('span',{class:'ic'},'📈'),h('small',null,t('Running businesses')),h('b',null,dg(run.length)),h('em',null,dg(all.length-run.length)+' '+t('closed'))),
    h('div',{class:'kpi c3'},h('span',{class:'ic'},'💸'),h('small',null,t('Money now in businesses')),h('b',null,tk(sum(run,x=>x.s.inBiz)))),
    h('div',{class:'kpi c4'},h('span',{class:'ic'},'📦'),h('small',null,t('Holding Value (cost)')),h('b',null,tk(sum(run,x=>x.s.hold)))),
    h('div',{class:'kpi c2'},h('span',{class:'ic'},'💰'),h('small',null,t('Net Profit (all)')),h('b',{class:sum(all,x=>x.s.net)<0?'neg':'pos'},tk(sum(all,x=>x.s.net))))));
  const box=h('div');
  const card=({b,s})=>h('div',{class:'sb-card'+(sbOpen(b)?'':' closed')},
    h('div',{class:'sb-h',onclick:()=>go('side/'+b.id)},h('b',null,'📈 '+nm(b)),h('span',{class:'badge '+(sbOpen(b)?'ok':'')},sbOpen(b)?t('Running'):t('Closed')+(b.closedOn?' • '+fd(b.closedOn):''))),
    h('div',{class:'sb-m'},[['Fund Out',s.out,'neg'],['Fund In',s.back,'pos'],['Still in business',s.inBiz,''],['Holding (cost)',s.hold,''],['Net Profit',s.net,s.net<0?'neg':'pos']].map(([l,val,c])=>h('div',null,h('small',null,t(l)),h('b',{class:c},tk(val))))),
    h('div',{class:'sb-f mut'},[b.startDate?t('Started')+' '+fd(b.startDate):'',accName(b.acc),b.closeNote||b.note||''].filter(Boolean).join(' • ')),
    h('div',{class:'acts'},btn('📈 '+t('Open'),()=>go('side/'+b.id),'sm act a-edit'),btn('🔎 '+t('Fund Trace'),()=>sbTraceModal(b),'sm act a-view'),
      W&&sbOpen(b)?btn('🔒 '+t('Close'),()=>sbCloseModal(b,()=>route()),'sm act a-del'):null,W&&!sbOpen(b)?btn('🔓 '+t('Reopen'),()=>sbReopen(b,()=>route()),'sm act a-pay'):null,
      can('side',3)?btn('✏️ '+t('Edit'),()=>editModal(sbCfg(),b,()=>{renderApp();route()}),'sm act a-view'):null));
  pg.append(tabs([['run','Running'],['closed','Closed'],['all','All']],k=>{box.innerHTML='';const L=all.filter(x=>k==='all'||(k==='run'?sbOpen(x.b):!sbOpen(x.b)));
    box.append(L.length?h('div',{class:'sb-grid'},L.map(card)):h('div',{class:'card empty'},k==='run'?t('No running stock business. Click ➕ New Stock Business to start one.'):t('No closed business yet.')))}),box)};
