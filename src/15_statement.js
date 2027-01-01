/* ===== DAILY STATEMENT (cash book with opening & closing), CREDIT SALES, CREDIT PARTY BALANCES, INVENTORY =====
   One page, four sheets. View in colour on screen, print each sheet (or all together) on A4.
   Time presets: Today, Yesterday, This Month, This Year, or any dates. */
const ST_PRE=[['today','Today'],['yesterday','Yesterday'],['thisMonth','This Month'],['thisYear','This Year']];
let ST_STATE={pre:'today',acc:'',tab:'day'};

/* group every money movement into a readable line */
function stGroup(f,dir){const k=f.kind;
  if(k==='sale')return'Cash Sales (paid on memo)';if(k==='purchase')return'Purchases (paid on memo)';
  if(k==='sret')return'Sales Return Refund';if(k==='pret')return'Purchase Return Refund';
  if(k==='payment'){const p=byId('parties',f.pid);const sup=p&&p.type==='supplier';return dir==='in'?(sup?'Received from Suppliers':'Due Collection from Customers'):(sup||!p?'Payment to Suppliers':'Paid to Customers')}
  if(k==='expense'){const hd=byId('heads',f.hd);return(dir==='in'?t('Income'):t('Expense'))+' — '+(hd?nm(hd):t('Other'))}
  if(k==='loan')return dir==='in'?'Loan Received':'Loan Given';if(k==='loanpay')return dir==='in'?'Loan Collection':'Loan Repayment';
  if(k==='side')return'Stock / Side Business';if(k==='commission')return'Commission Received';
  if(k==='transfer')return(dir==='in'?t('Transfer from')+' ':t('Transfer to')+' ')+accName(f.cp);
  if(k==='deposit')return'Capital / Deposit';if(k==='withdraw')return'Owner Withdrawal';if(k==='adjust')return'Balance Adjustment';
  if(k==='opening')return'Opening Balance (account)';return KIND_FLOW[k]||k}
function stAccs(sel){const vis=DB.accounts.filter(a=>accVis(a));
  if(sel==='all')return vis.map(a=>a.id);if(sel==='cash')return vis.filter(a=>accGroup(a)==='cash').map(a=>a.id);if(sel)return[sel];
  return[byId('accounts','a_cash')&&accVis('a_cash')?'a_cash':(vis[0]||{}).id]}
function stCalc(r0,r1,sel){const A=new Set(stAccs(sel));let op=0;const IN={},OUT={};let tin=0,tout=0;
  for(const f of moneyFlows()){if(!A.has(f.acc))continue;if(f.kind==='transfer'&&A.has(f.cp))continue; /* money moved between the chosen accounts */
    if(f.date<r0){op+=f.inA-f.outA;continue}if(f.date>r1)continue;
    if(f.kind==='opening'&&(!r0||r0==='0000-01-01')){op+=f.inA-f.outA;continue}
    if(f.inA){const g=t(stGroup(f,'in'));IN[g]=(IN[g]||0)+f.inA;tin+=f.inA}if(f.outA){const g=t(stGroup(f,'out'));OUT[g]=(OUT[g]||0)+f.outA;tout+=f.outA}}
  const close=r2(op+tin-tout);const ab=accBalances(r1<'9999'?r1:null);const actual=r2(sum([...A],id=>ab[id]||0));
  const S=DB.vouchers.filter(v=>v.kind==='sale'&&v.date>=r0&&v.date<=r1);const cr=S.filter(v=>num(v.total)-num(v.paid)>0.5);
  return{op:r2(op),tin:r2(tin),tout:r2(tout),close,actual,match:Math.abs(close-actual)<0.01,IN:Object.entries(IN).sort((a,b)=>b[1]-a[1]),OUT:Object.entries(OUT).sort((a,b)=>b[1]-a[1]),
    sales:r2(sum(S,v=>v.total)),cashSales:r2(sum(S,v=>v.paid)),credit:r2(sum(cr,v=>num(v.total)-num(v.paid))),creditN:cr.length,cr,accs:[...A]}}
function stCreditRows(c){return c.cr.map(v=>{const p=byId('parties',v.partyId)||{};return{date:v.date,no:v.no,party:vParty(v),mob:v.custPhone||p.phone||'',items:(v.items||[]).map(i=>nm(byId('products',i.pid)||{name:'?'})+' × '+fq(i.qty)).join(', '),total:num(v.total),paid:num(v.paid),due:r2(num(v.total)-num(v.paid)),v}}).sort((a,b)=>a.date<b.date?-1:1)}
function stPartyRows(r1){const up=r1<'9999'?r1:null;return DB.parties.filter(p=>p.type!=='supplier'&&p.id!=='p_walk').map(p=>{const b=partyBalance(p.id,up);const last=DB.vouchers.filter(v=>v.partyId===p.id&&v.kind==='sale'&&(!up||v.date<=up)).reduce((m,v)=>v.date>m?v.date:m,'');return{p,name:nm(p),mob:p.phone||'',addr:p.address||'',last,bal:b}}).filter(x=>x.bal>0.5).sort((a,b)=>b.bal-a.bal)}
function stStockRows(r1){const up=r1<'9999'?r1:null;const sm=stockMap(up),cm=costMap(up);return DB.products.map(p=>({p,code:p.code||'',name:nm(p),cat:nm(catOf(p)||{name:''}),q:r2(sm[p.id]||0),u:unitName(p.unit),c:cm[p.id]||0,v:r2((sm[p.id]||0)*(cm[p.id]||0))})).filter(x=>Math.abs(x.q)>0.0001).sort((a,b)=>a.cat<b.cat?-1:a.cat>b.cat?1:a.name<b.name?-1:1)}

function stDailyCredit(r0,r1){const M={};for(const v of DB.vouchers){if(v.kind!=='sale'||v.date<r0||v.date>r1)continue;const d=M[v.date]||(M[v.date]={date:v.date,n:0,cn:0,sales:0,cash:0,credit:0,labour:0});d.n++;d.sales+=num(v.total);d.cash+=num(v.paid);d.labour+=num(v.labour);const due=num(v.total)-num(v.paid);if(due>0.5){d.cn++;d.credit+=due}}
  return Object.values(M).map(d=>({...d,sales:r2(d.sales),cash:r2(d.cash),credit:r2(d.credit),labour:r2(d.labour)})).sort((a,b)=>a.date<b.date?-1:1)}
const ST_DC_COLS=[{l:'Date',k:'date',t:'date'},{l:'Memos',k:'n',t:'num',tot:1},{l:'Credit Memos',k:'cn',t:'num',tot:1},{l:'Total Sales',k:'sales',t:'money',tot:1},{l:'Cash Received',k:'cash',t:'money',tot:1,cls:'pos'},{l:'Credit Sales',k:'credit',t:'money',tot:1,cls:'neg b'},{l:'Labour',k:'labour',t:'money',tot:1}];
const ST_CR_COLS=[{l:'Date',k:'date',t:'date'},{l:'Invoice',k:'no'},{l:'Customer',k:'party'},{l:'Mobile',k:'mob'},{l:'Items',k:'items',cls:'mut'},{l:'Bill Total',k:'total',t:'money',tot:1},{l:'Paid',k:'paid',t:'money',tot:1},{l:'Credit (Due)',k:'due',t:'money',tot:1,cls:'neg b'}];
const ST_PB_COLS=[{l:'Customer',k:'name'},{l:'Mobile',k:'mob'},{l:'Address',k:'addr',cls:'mut'},{l:'Last Sale',k:'last',t:'date'},{l:'Balance Due',k:'bal',t:'money',tot:1,cls:'pos b'}];
const ST_IV_COLS=[{l:'Code',k:'code'},{l:'Product',k:'name'},{l:'Category',k:'cat'},{l:'Stock',k:'q',t:'qty'},{l:'Unit',k:'u'},{l:'Avg Cost',k:'c',t:'money'},{l:'Stock Value',k:'v',t:'money',tot:1}];

ROUTES.statement=v=>{
  if(!guard(v,'reports'))return;const pg=h('div',{class:'page st-page'});v.append(pg);
  const dr=dateRange(ST_STATE.pre,()=>{ST_STATE.pre='custom';chips();draw()});
  {const ps=dr.el.querySelector('select');if(ps)ps.style.display='none'}
  const accOpts=[['',accName(stAccs('')[0]||'a_cash')],...(DB.accounts.filter(a=>accVis(a)).length>1?[['cash',t('All cash accounts')],['all',t('All fund accounts')]]:[]),...DB.accounts.filter(a=>a.active!==false&&accVis(a)&&a.id!==stAccs('')[0]).map(a=>[a.id,nm(a)])];
  const fAcc=select(accOpts,ST_STATE.acc);fAcc.addEventListener('change',()=>{ST_STATE.acc=fAcc.value;draw()});
  const chipBox=h('div',{class:'st-chips'});
  const chips=()=>{chipBox.innerHTML='';ST_PRE.forEach(([k,l])=>chipBox.append(h('button',{type:'button',class:'st-chip'+(ST_STATE.pre===k?' on':''),onclick:()=>{ST_STATE.pre=k;const r=presetRange(k);dr.set(r[0],r[1]);chips();draw()}},t(l))))};
  if(ST_STATE.pre!=='custom'){const r=presetRange(ST_STATE.pre);if(r)dr.set(r[0],r[1])}chips();
  pg.append(pageHead('📊 '+t('Daily Statement'),btn('🖨 '+t('Print this sheet'),()=>stPrint(ST_STATE.tab),'pri'),btn('🖨 '+t('Print all sheets'),()=>stPrint('all'))),
    h('div',{class:'card st-bar'},chipBox,dr.el,h('label',{class:'st-acc'},h('span',null,t('Fund')),fAcc)));
  const body=h('div');const tabBox=h('div');pg.append(tabBox,body);
  const TABS=[['day','📒 Daily Statement'],['dcredit','📅 Daily Credit Sales'],['credit','🧾 Credit Sales'],['party','👥 Credit Party Balances'],['stock','📦 Inventory'],['labour','👷 Labour Bill']];
  const drawTabs=()=>{tabBox.innerHTML='';tabBox.append(h('div',{class:'st-tabs'},TABS.map(([k,l])=>h('button',{type:'button',class:'st-tab'+(ST_STATE.tab===k?' on':''),onclick:()=>{ST_STATE.tab=k;drawTabs();draw()}},t(l)))))};drawTabs();
  function draw(){body.innerHTML='';const[r0,r1]=dr.get();const c=stCalc(r0,r1,ST_STATE.acc);const per=dr.label();
    if(ST_STATE.tab==='day'){
      const kp=(cls,ic,l,val,sub)=>h('div',{class:'st-k '+cls},h('span',{class:'st-ic'},ic),h('div',null,h('small',null,t(l)),h('b',null,tk(val)),sub?h('em',null,sub):null));
      body.append(h('div',{class:'st-kpis'},kp('k-op','🏁','Opening Balance',c.op,accsLabel(c.accs)),kp('k-in','⬇️','Total Received',c.tin,dg(c.IN.length)+' '+t('heads')),kp('k-out','⬆️','Total Paid / Spent',c.tout,dg(c.OUT.length)+' '+t('heads')),
        kp('k-cl','🏦','Closing Balance',c.close,c.match?'✓ '+t('Matches fund balance'):'⚠ '+t('Fund balance')+': '+fmt(c.actual))));
      const side=(cls,title,rows,total,first,last)=>h('div',{class:'st-side '+cls},h('div',{class:'st-sh'},t(title)),
        h('table',{class:'st-t'},h('tbody',null,first?h('tr',{class:'st-op'},h('td',null,t(first[0])),h('td',{class:'r'},fmt(first[1]))):null,
          rows.length?rows.map(([g,a])=>h('tr',null,h('td',null,g),h('td',{class:'r'},fmt(a)))):h('tr',null,h('td',{class:'mut',colspan:2},t('Nothing in this period'))),
          last?h('tr',{class:'st-op'},h('td',null,t(last[0])),h('td',{class:'r'},fmt(last[1]))):null),
          h('tfoot',null,h('tr',null,h('td',null,t('Total')),h('td',{class:'r'},fmt(total))))));
      body.append(h('div',{class:'st-two'},side('st-l','Receipts (Money In)',c.IN,r2(c.op+c.tin),['Opening Balance',c.op]),side('st-r','Payments & Expenses (Money Out)',c.OUT,r2(c.tout+c.close),null,['Closing Balance',c.close])));
      body.append(h('div',{class:'st-credit',onclick:()=>{ST_STATE.tab='credit';drawTabs();draw()}},h('span',{class:'st-ic'},'🧾'),h('div',null,h('small',null,t('Total Credit Sales in this period')),h('b',null,tk(c.credit)),h('em',null,dg(c.creditN)+' '+t('credit invoices')+' • '+t('Total sales')+' '+fmt(c.sales)+' • '+t('Cash received on memos')+' '+fmt(c.cashSales))),h('span',{class:'st-go'},t('See details')+' →')))
      {const L=labTotals(r0,r1);body.append(h('div',{class:'st-credit st-lab',onclick:()=>{ST_STATE.tab='labour';drawTabs();draw()}},h('span',{class:'st-ic'},'👷'),h('div',null,h('small',null,t('Labour Bill in this period')),h('b',null,tk(L.chg)),h('em',null,dg(L.n)+' '+t('memos')+' • '+t('Paid to labour')+' '+fmt(L.paid)+' • '+t('Unpaid now')+' '+fmt(labUnpaid()))),h('span',{class:'st-go'},t('See details')+' →')))}}
    else if(ST_STATE.tab==='dcredit'){const R=stDailyCredit(r0,r1);body.append(h('div',{class:'st-band b-amber'},'📅 '+t('Daily Credit Sales')+' — '+per+' — '+t('Total Credit')+': ',h('b',null,tk(sum(R,x=>x.credit)))),h('div',{class:'card'},tbl(ST_DC_COLS,R,{empty:t('No sales in this period')})))}
    else if(ST_STATE.tab==='labour'){const X=labRowsRun(r0,r1);const chg=sum(X.rows,x=>x.chg),paid=sum(X.rows,x=>x.paid);body.append(h('div',{class:'st-band b-blue'},'👷 '+t('Labour Bill')+' — '+per+' — '+t('Charged')+' '+fmt(chg)+' • '+t('Paid')+' '+fmt(paid)+' • '+t('Unpaid at end')+': ',h('b',null,tk(r2(X.op+chg-paid)))),
      can('expenses',2)?h('div',{class:'pa',style:{marginBottom:'10px'}},btn('💵 '+t('Pay Labour'),()=>labPayModal(()=>draw()),'pri')):null,h('div',{class:'card'},tbl(LAB_COLS,X.rows,{empty:t('No labour bill in this period')})))}
    else if(ST_STATE.tab==='credit'){const R=stCreditRows(c);body.append(h('div',{class:'st-band b-amber'},'🧾 '+t('Credit Sales')+' — '+per+' — '+t('Total Credit')+': ',h('b',null,tk(sum(R,x=>x.due)))),h('div',{class:'card'},tbl(ST_CR_COLS.concat([{l:'',f:r=>btn('🖨',()=>previewVoucher(r.v),'sm ghost')}]),R,{empty:t('No credit sales in this period')})))}
    else if(ST_STATE.tab==='party'){const R=stPartyRows(r1);body.append(h('div',{class:'st-band b-green'},'👥 '+t('Credit Party Balances')+' — '+t('as of')+' '+(r1<'9999'?fd(r1):t('today'))+' — '+t('Total Receivable')+': ',h('b',null,tk(sum(R,x=>x.bal))),' ('+dg(R.length)+')'),h('div',{class:'card'},tbl(ST_PB_COLS,R,{empty:t('No customer owes money')})))}
    else{const R=stStockRows(r1);const byCat={};R.forEach(x=>byCat[x.cat||'—']=(byCat[x.cat||'—']||0)+x.v);
      body.append(h('div',{class:'st-band b-blue'},'📦 '+t('Inventory')+' — '+t('as of')+' '+(r1<'9999'?fd(r1):t('today'))+' — '+t('Stock Value')+': ',h('b',null,tk(sum(R,x=>x.v))),' ('+dg(R.length)+' '+t('items')+')'),
        h('div',{class:'st-cats'},Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([k,val])=>h('div',{class:'st-cat'},h('small',null,k),h('b',null,fmt(val))))),
        h('div',{class:'card'},tbl(ST_IV_COLS.map(x=>x.k==='q'?{...x,cls:r=>r.q<0?'neg b':''}:x),R,{empty:t('No stock')})))}}
  draw();
  ROUTES.statement._get=()=>({r:dr.get(),label:dr.label()});
};
function accsLabel(ids){return ids.length===1?accName(ids[0]):dg(ids.length)+' '+t('fund accounts')}

/* ===== PRINT (A4) ===== */
function stPrint(which){const g=ROUTES.statement._get?ROUTES.statement._get():{r:presetRange('today'),label:''};const[r0,r1]=g.r;const per=g.label;const c=stCalc(r0,r1,ST_STATE.acc);const S=DB.settings;
  const F=x=>esc(fmt(x));const foot=`<div class="rp-f"><span>${esc(t('Printed by'))}: ${esc(ME.name)} • ${esc(new Date().toLocaleString())}</span><span>Software by ${esc(S.developer)}</span></div>`;
  const list=(title,cols,rows,meta)=>{const head=cols.map(c=>`<th class="${isNumCol(c)?'r':''}">${esc(t(c.l))}</th>`).join('');
    const body=rows.map(r=>'<tr>'+cols.map(c=>{const v=plain(c,r);const s=v==null?'':isNumCol(c)||c.t==='date'?fmtT(c,v):v;return`<td class="${isNumCol(c)?'r':''}">${esc(s)}</td>`}).join('')+'</tr>').join('');
    const ft='<tfoot><tr>'+cols.map((c,i)=>`<td class="${isNumCol(c)?'r':''}">${c.tot?esc(fmtT(c,sum(rows,r=>cellVal(c,r)))):i===0?esc(t('Total')+' ('+rows.length+')'):''}</td>`).join('')+'</tr></tfoot>';
    return`<div class="rp st-pg">${a4Head(t(title),meta)}<table><thead><tr>${head}</tr></thead><tbody>${body||`<tr><td colspan="${cols.length}">${esc(t('No records found'))}</td></tr>`}</tbody>${ft}</table>${foot}</div>`};
  const day=()=>{const n=Math.max(c.IN.length+1,c.OUT.length+1);const L=[[t('Opening Balance'),c.op,1],...c.IN.map(x=>[x[0],x[1]])],R=[...c.OUT.map(x=>[x[0],x[1]]),[t('Closing Balance'),c.close,1]];
    let rows='';for(let i=0;i<n;i++){const a=L[i],b=R[i];rows+=`<tr><td${a&&a[2]?' style="font-weight:700"':''}>${a?esc(a[0]):''}</td><td class="r"${a&&a[2]?' style="font-weight:700"':''}>${a?F(a[1]):''}</td><td${b&&b[2]?' style="font-weight:700"':''}>${b?esc(b[0]):''}</td><td class="r"${b&&b[2]?' style="font-weight:700"':''}>${b?F(b[1]):''}</td></tr>`}
    return`<div class="rp st-pg">${a4Head(t('Daily Statement'),per,t('Fund')+': '+accsLabel(c.accs))}<table><thead><tr><th>${esc(t('Receipts (Money In)'))}</th><th class="r">${esc(t('Amount'))}</th><th>${esc(t('Payments & Expenses (Money Out)'))}</th><th class="r">${esc(t('Amount'))}</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><td>${esc(t('Total'))}</td><td class="r">${F(c.op+c.tin)}</td><td>${esc(t('Total'))}</td><td class="r">${F(c.tout+c.close)}</td></tr></tfoot></table>
      <table style="margin-top:10px"><tbody><tr><td>${esc(t('Opening Balance'))}</td><td class="r">${F(c.op)}</td><td>${esc(t('Total Received'))}</td><td class="r">${F(c.tin)}</td><td>${esc(t('Total Paid / Spent'))}</td><td class="r">${F(c.tout)}</td><td><b>${esc(t('Closing Balance'))}</b></td><td class="r"><b>${F(c.close)}</b></td></tr></tbody></table>
      <table style="margin-top:10px"><tbody><tr><td><b>${esc(t('Total Credit Sales in this period'))}</b> (${esc(dg(c.creditN))} ${esc(t('credit invoices'))})</td><td class="r"><b>${F(c.credit)}</b></td><td>${esc(t('Total sales'))}</td><td class="r">${F(c.sales)}</td></tr></tbody></table>${(()=>{const L=labTotals(r0,r1);return`<table style="margin-top:6px"><tbody><tr><td><b>${esc(t('Labour Bill in this period'))}</b></td><td class="r"><b>${F(L.chg)}</b></td><td>${esc(t('Paid to labour'))}</td><td class="r">${F(L.paid)}</td><td>${esc(t('Unpaid now'))}</td><td class="r">${F(labUnpaid())}</td></tr></tbody></table>`})()}
      <div style="display:flex;justify-content:space-between;margin-top:40px"><span>${esc(t('Prepared by'))}</span><span>${esc(t('Checked by'))}</span><span>${esc(t('Authorised Signature'))}</span></div>${foot}</div>`};
  const sheets={day,dcredit:()=>list('Daily Credit Sales',ST_DC_COLS,stDailyCredit(r0,r1),per),labour:()=>{const X=labRowsRun(r0,r1);return list('Labour Bill',LAB_COLS,X.rows,per+' • '+t('Opening unpaid')+': '+fmt(X.op)+' • '+t('Unpaid now')+': '+fmt(labUnpaid()))},credit:()=>list('Credit Sales Statement',ST_CR_COLS,stCreditRows(c),per),party:()=>list('Credit Party Balances',ST_PB_COLS,stPartyRows(r1),t('as of')+' '+(r1<'9999'?fd(r1):t('today'))),stock:()=>list('Inventory',ST_IV_COLS,stStockRows(r1),t('as of')+' '+(r1<'9999'?fd(r1):t('today')))};
  const html=which==='all'?['day','dcredit','credit','party','stock','labour'].map(k=>sheets[k]()).join('<div style="page-break-after:always"></div>'):sheets[which]();
  logAct('Printed statement '+which+' '+per);doPrint(html,'A4')}
