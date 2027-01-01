/* ===== DASHBOARD ===== */
ROUTES.dashboard=v=>{
  if(!guard(v,'dashboard'))return;
  const pg=h('div',{class:'page'});v.append(pg);
  const td=today(),mr=presetRange('thisMonth');
  const S=DB.vouchers.filter(x=>x.kind==='sale'),P=DB.vouchers.filter(x=>x.kind==='purchase');
  const todaySale=sum(S.filter(x=>x.date===td),x=>x.total),monthSale=sum(S.filter(x=>inR(x.date,mr)),x=>x.total)-sum(DB.vouchers.filter(x=>x.kind==='sret'&&inR(x.date,mr)),x=>x.total);
  const monthPur=sum(P.filter(x=>inR(x.date,mr)),x=>x.total);
  const todayCol=sum(S.filter(x=>x.date===td),x=>x.paid)+sum(DB.payments.filter(x=>x.type==='receive'&&x.date===td),x=>x.amount);
  let rec=0,pay=0;DB.parties.forEach(p=>{const b=partyBalance(p.id);if(b>0)rec+=b;else pay-=b});
  const sm=stockMap(),cm=costMap();const stockVal=sum(DB.products,p=>Math.max(0,sm[p.id]||0)*(cm[p.id]||0));
  const monthExp=sum(DB.expenses.filter(e=>inR(e.date,mr)&&e.scope==='outlet'&&num(e.amount)>0),e=>e.amount);
  const loanOut=sum(DB.loans.filter(l=>l.kind==='taken'),l=>loanStatus(l).outstanding);
  const ab=accBalances();
  const greet=new Date().getHours()<12?t('Good morning'):new Date().getHours()<17?t('Good afternoon'):t('Good evening');
  pg.append(pageHead(h('span',null,greet+', '+ME.name,h('div',{class:'dash-greet'},new Date().toLocaleDateString(isBn()?'bn-BD':'en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))),can('reports')?btn('📊 '+t('Daily Statement'),()=>go('statement'),'sm st-dbtn'):null,(isAdmin()||can('settings'))?btn('💾 '+t('Backup'),()=>backupCentre(),'sm'):null,(isAdmin()||can('settings'))?btn('{ } '+t('JSON Backup'),()=>jsonBackup(),'sm'):null));
  const qa=(ic,l,sub,cls,to,key)=>h('button',{type:'button',class:'qa '+cls,onclick:()=>go(to)},h('span',{class:'qa-ic'},ic),h('span',{class:'qa-t'},h('b',null,t(l)),h('small',null,t(sub))),key?h('kbd',null,key):null);
  const QA=[can('sales',2)?qa('🧾','New Sale','Make an invoice','q1','voucher/sale','Alt+N'):null,can('purchases',2)?qa('📥','New Purchase','Goods bought from a supplier','q2','voucher/purchase','Alt+P'):null,can('payments',2)?qa('💳','Receive / Pay','Collection or payment','q3','payments','Alt+R'):null,can('expenses',2)?qa('💸','Expense','Shop or other cost','q4','expenses','Alt+E'):null,can('accounts',2)&&!fundLimit()?qa('🏦','BANKING','Bank, DPS / FDR & loan','q5','banking',''):null].filter(Boolean);
  if(QA.length)pg.append(h('div',{class:'qas'},QA));
  const kp=(ic,l,val,cls,sub,goTo)=>h('div',{class:'kpi '+cls+(ic?'':' noic'),style:goTo?{cursor:'pointer'}:null,onclick:goTo||null},ic?h('div',{class:'ic'},ic):null,h('small',null,t(l)),h('b',null,String(val).replace(/\.00$/,'')),sub?h('em',null,sub):null);
  {/* Opening balance of the day = Main Outlet Cash at the start of today (shown to every user) */
    const mc=byId('accounts','a_cash')?'a_cash':((DB.accounts.find(a=>accGroup(a)==='cash')||{}).id);
    if(mc){let op=0,tin=0,tout=0;for(const f of moneyFlows()){if(f.acc!==mc)continue;if(f.date<td)op+=f.inA-f.outA;else if(f.date===td){tin+=f.inA;tout+=f.outA}}
      const now=op+tin-tout;const cell=(l,val,cls)=>h('div',{class:'ob-c'},h('small',null,t(l)),h('b',{class:cls||''},tk(val)));
      pg.append(h('div',{class:'card ob-card',onclick:()=>{if(can('reports'))openReport('cashbook',{account:mc,preset:'today'})},style:{cursor:can('reports')?'pointer':'default'}},
        h('div',{class:'ob-h'},h('span',{class:'ob-ic'},'🏦'),h('div',null,h('div',{class:'ob-t'},t('Opening Balance')),h('small',{class:'mut'},accName(mc)+' • '+fd(td)))),
        h('div',{class:'ob-grid'},cell('Opening Balance',op,op<0?'neg':''),cell('Cash in today',tin,'pos'),cell('Cash out today',tout,'neg'),cell('Cash now',now,now<0?'neg':'b'))))}}
  if(can('sales'))pg.append(labourBox());
  pg.append(h('div',{style:{marginBottom:'16px'}},quranWidget()));
  {const lb=DB.settings.lastBackup;const days=lb?(Date.now()-new Date(lb))/864e5:999;if(days>1&&(ME.role==='admin'||can('settings')))pg.append(h('div',{class:'card',style:{display:'flex',gap:'12px',alignItems:'center',flexWrap:'wrap',borderColor:'var(--acc)'}},h('span',{style:{fontSize:'22px'}},'💾'),h('div',{style:{flex:1,minWidth:'200px'}},h('b',null,lb?t('Last backup was')+' '+dg(Math.floor(days))+' '+t('days ago'):t('No backup taken yet.')),h('div',{class:'hint'},t('Download an Excel backup and keep it on a pen drive or Google Drive.'))),btn('📗 '+t('Excel Backup (.xlsx)'),()=>{try{downloadExcelBackup('dashboard');route()}catch(e){toast(t('Download is not available here'),'err')}},'pri'),btn('🟩 '+t('Google Sheets'),()=>{try{downloadExcelBackup('Google Sheets');openGoogleSheets();route()}catch(e){}})))}
  pg.append(h('div',{class:'kpis k4 dash'},
      kp('🧾',"Today's Sales",tk(todaySale),'c1 in',dg(S.filter(x=>x.date===td).length)+' '+t('invoices')+' • 👷 '+t('Labour')+' '+fmt(sum(S.filter(x=>x.date===td),x=>x.labour)),()=>openReport('sales',{preset:'today'})),
      kp('📈','This Month Sales',tk(monthSale),'c1 in',t('net of returns'),()=>openReport('sales')),
      kp('💰',"Today's Collection",tk(todayCol),'c1 in','',()=>openReport('collections',{preset:'today'})),
      kp('📥','This Month Purchase',tk(monthPur),'c3 out','',()=>openReport('purchases')),
      kp('👥','Total Receivable',tk(rec),'c1 in',t('from customers'),()=>openReport('custBal')),
      kp('🚚','Total Payable',tk(pay),'c3 out',t('to suppliers'),()=>openReport('suppBal')),
      kp('📦','Stock Value',tk(stockVal),'c4',t('at average cost'),()=>openReport('stockAsOf')),
      kp('💸','Month Expenses',tk(monthExp),'c3 out','',()=>openReport('expHead'))));
  // chart
  const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(iso(d))}
  const sv=days.map(d=>sum(S.filter(x=>x.date===d),x=>x.total)),pv=days.map(d=>sum(P.filter(x=>x.date===d),x=>x.total));
  const chartBox=h('div',{class:'chart'});
  const drawChart=()=>{const W=chartBox.clientWidth||600,H=220,pad=34,mx=Math.max(1000,...sv,...pv);const bw=(W-pad-10)/days.length;let s=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
    for(let g=0;g<=4;g++){const y=H-24-(H-40)*g/4;s+=`<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--bd)"/><text x="${pad-4}" y="${y+4}" font-size="10" text-anchor="end" fill="var(--mut)">${esc(shortN(mx*g/4))}</text>`}
    days.forEach((d,i)=>{const x=pad+i*bw+bw*.12,w=bw*.36;const h1=(H-40)*sv[i]/mx,h2=(H-40)*pv[i]/mx;s+=`<rect x="${x}" y="${H-24-h1}" width="${w}" height="${h1}" rx="2" fill="var(--pri)"><title>${esc(fd(d)+' '+t('Sales')+': '+fmt(sv[i]))}</title></rect><rect x="${x+w+2}" y="${H-24-h2}" width="${w}" height="${h2}" rx="2" fill="var(--acc)"><title>${esc(fd(d)+' '+t('Purchase')+': '+fmt(pv[i]))}</title></rect>`;if(W>520||i%2===0)s+=`<text x="${x+w}" y="${H-8}" font-size="10" text-anchor="middle" fill="var(--mut)">${esc(dg(d.slice(8)+'/'+d.slice(5,7)))}</text>`});
    chartBox.innerHTML=s+'</svg>'};
  const accCard=h('div',{class:'card'},h('h3',null,t('Cash & Bank Balances')),h('div',{class:'list-mini'},DB.accounts.filter(accVis).map(a=>h('div',null,h('span',null,(a.type==='bank'?'🏦 ':'💵 ')+nm(a)),h('b',{class:(ab[a.id]||0)<0?'neg':''},tk(ab[a.id]||0)))),h('div',null,h('b',null,t('Total')),h('b',null,tk(sum(Object.values(ab))))),h('div',{style:{cursor:'pointer'},onclick:()=>go('loans')},h('span',null,'🤝 '+t('Loan Outstanding')),h('b',{class:loanOut?'neg':''},tk(loanOut)))));
  pg.append(h('div',{class:'grid2',style:{gridTemplateColumns:'minmax(0,1.6fr) minmax(0,1fr)'}},h('div',{class:'card'},h('h3',null,t('Sales vs Purchase — last 14 days')),chartBox,h('div',{class:'legend'},h('span',null,h('i',{style:{background:'var(--pri)'}}),t('Sales')),h('span',null,h('i',{style:{background:'var(--acc)'}}),t('Purchase')))),accCard));
  setTimeout(drawChart,0);const ro=new ResizeObserver(drawChart);ro.observe(chartBox);
  // low stock, recent, top due, side
  const moved=new Set(stockMoves().map(x=>x.pid));const low=DB.products.filter(p=>p.active!==false&&lowLevel(p)>0&&moved.has(p.id)&&(sm[p.id]||0)<lowLevel(p));
  const dues=DB.parties.map(p=>({p,b:partyBalance(p.id)})).filter(x=>x.b>0).sort((a,b)=>b.b-a.b).slice(0,8);
  const recent=[...DB.vouchers].sort((a,b)=>ts(b)<ts(a)?-1:1).slice(0,8);
  pg.append(h('div',{class:'grid3'},
    h('div',{class:'card'},h('h3',null,'⚠ '+t('Low Stock')),low.length?h('div',{class:'list-mini'},low.slice(0,10).map(p=>h('div',null,h('span',null,nm(p)),h('b',{class:'neg'},fq(sm[p.id]||0)+' '+unitName(p.unit))))):h('p',{class:'mut'},t('All products are above reorder level.'))),
    h('div',{class:'card'},h('h3',null,t('Top Customer Dues')),dues.length?h('div',{class:'list-mini'},dues.map(x=>h('div',{style:{cursor:'pointer'},onclick:()=>openReport('custLedger',{party:x.p.id})},h('span',null,nm(x.p)),h('b',null,tk(x.b))))):h('p',{class:'mut'},t('No dues.'))),
    h('div',{class:'card'},h('h3',null,t('Recent Transactions')),recent.length?h('div',{class:'list-mini'},recent.map(x=>h('div',{style:{cursor:'pointer'},onclick:()=>previewVoucher(x)},h('span',null,x.no+' • '+vParty(x),h('br'),h('small',{class:'mut'},t(KIND[x.kind].l)+' • '+fd(x.date))),h('b',null,tk(x.total))))):h('p',{class:'mut'},t('No transactions yet.')))));
  if(can('side'))pg.append(h('div',{class:'card'},h('h3',null,t('Side Business')),h('div',{class:'kpis',style:{marginBottom:0}},DB.sideBiz.map(b=>{const c=sideCalc(b.id);return kp('📈',nm(b),tk(c.hold),'c4',t('Holding (cost)')+' • '+t('Profit')+': '+fmt(c.net),()=>go('side/'+b.id))}))));
  pg.append(h('p',{class:'hint'},'⌨ ',h('span',{class:'kbd'},'Enter'),' '+t('moves to next field')+' • ',h('span',{class:'kbd'},'Ctrl+K'),' '+t('search')+' • ',h('span',{class:'kbd'},'Ctrl+S'),' '+t('save')+' • ',h('span',{class:'kbd'},'Alt+N'),' '+t('new sale')+' • ',h('span',{class:'kbd'},'Alt+P'),' '+t('new purchase')+' • ',h('span',{class:'kbd'},'Alt+R'),' '+t('collection')));
};
function shortN(n){n=Math.round(n);if(n>=1e7)return dg((n/1e7).toFixed(1))+(isBn()?' কো':' Cr');if(n>=1e5)return dg((n/1e5).toFixed(1))+(isBn()?' লা':' L');if(n>=1e3)return dg((n/1e3).toFixed(0))+'K';return dg(n)}

/* ===== VOUCHER (Sale / Purchase / Returns) ===== */
function prodItems(){const sm=stockMap();return DB.products.filter(p=>p.active!==false).map(p=>({v:p.id,l:nm(p),s:prodSub(p)+' • '+t('Stock')+': '+fq(sm[p.id]||0)+' '+unitName(p.unit),k:(p.code||'')+' '+p.name+' '+(p.nameBn||'')}))}
/* Grand total rounded to whole taka: .50 and above goes up, below .50 goes down (Settings: Round grand total) */
function roundTot(x){x=r2(x);if(DB.settings.roundTotal===false)return x;return Math.sign(x)*Math.round(Math.abs(x)+1e-9)}
function partyAdder(type){return(name,done)=>{type=type||'customer';const ex=DB.parties.find(p=>(p.type===type||p.type==='both')&&p.name.toLowerCase()===name.toLowerCase());if(ex){done(ex.id);return}
  const r={id:uid(),type,name,openingType:type==='supplier'?'cr':'dr',createdAt:new Date().toISOString(),createdBy:ME.username};upsert('parties',r);logAct('New party '+name);toast((type==='supplier'?t('New supplier added'):t('New customer added'))+': '+name);done(r.id)}}
function headAdder(scope){return(name,done)=>{const sc=typeof scope==='function'?scope():(scope||'outlet');const ex=DB.heads.find(x=>!x.sys&&x.scope===sc&&nm(x).toLowerCase()===name.toLowerCase());if(ex){done(ex.id);return}
  const r={id:uid(),name,scope:sc,createdAt:new Date().toISOString(),createdBy:ME.username};upsert('heads',r);logAct('New expense head '+name);toast(t('New expense head added')+': '+name);done(r.id)}}
function partyItemsFor(type){return()=>DB.parties.filter(p=>!type||p.type===type||p.type==='both').map(p=>({v:p.id,l:nm(p)+(p.phone?' — '+p.phone:''),s:[p.address,t('Bal')+': '+balTxt(partyBalance(p.id),true)].filter(Boolean).join(' • '),k:p.name+' '+(p.nameBn||'')}))}
const accItems=()=>DB.accounts.filter(a=>a.active!==false&&accVis(a)).map(a=>({v:a.id,l:nm(a)+(a.id===DB.settings.defaultAcc?' ⭐':''),s:(a.type==='cash'?t('Cash'):t('Bank'))+(a.accNo?' • '+a.accNo:''),k:[a.bank,a.accNo,a.accTitle].join(' ')}));
function quickParty(type,done){editModal(partyCfg(type),null,done)}
ROUTES.voucher=(v,kind,mode,id)=>{
  const K=KIND[kind];if(!K)return;if(!guard(v,K.mod,mode==='edit'?3:2))return;
  const old=mode==='edit'?DB.vouchers.find(x=>x.id===id):null;
  const d=old?JSON.parse(JSON.stringify(old)):{id:uid(),kind,no:nextNo(kind),date:today(),partyId:kind==='sale'?'p_walk':'',outletId:(typeof VOUCHER_LOT!=='undefined'&&VOUCHER_LOT)||DB.outlets[0]?.id||'o_main',items:[],discount:0,carrying:0,labour:0,paid:0,acc:defAcc(),note:''};
  const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead(t(old?'Edit':'New')+' '+t(K.l)+(old?' — '+old.no:''),old?btn('🕘 '+t('Edit History'),()=>showRecHistory('vouchers',old.id)):null,kind==='sale'?btn('👁 '+t('Sample Invoice'),()=>showSampleInvoice()):null,btn('📄 '+t('List'),()=>go('vouchers/'+K.list))));
  const fDate=h('input',{type:'date',class:'inp',value:d.date}),fNo=h('input',{class:'inp',value:d.no});
  const pInfo=h('div',{class:'pinfo'});
  const fRef=h('input',{class:'inp',value:d.ref||'',placeholder:kind.includes('ret')?t('Original invoice no'):''});
  const cParty=combo({items:partyItemsFor(K.party),value:d.partyId,allowEmpty:false,onSelect:()=>{showParty();calc()},onAdd:can('parties',2)?partyAdder(K.party):null,addLabel:K.party==='supplier'?'Add new supplier':'Add new customer'});
  if(typeof VOUCHER_LOT!=='undefined')VOUCHER_LOT=null;
  const fOutlet=select(DB.outlets.filter(o=>o.status!=='closed'||o.id===d.outletId).map(o=>[o.id,(o.kind==='lot'?'📦 '+t('Stock Lot')+': ':'')+nm(o)]),d.outletId);fOutlet.addEventListener('change',()=>rows.forEach(r=>r.upd&&r.upd()));
  const walk=h('div',{class:'fgrid c3',style:{marginTop:'8px'}});
  const fCN=h('input',{class:'inp',value:d.custName||'',placeholder:t('Customer name')}),fCP=h('input',{class:'inp',value:d.custPhone||'',placeholder:t('Mobile')}),fCA=h('input',{class:'inp',value:d.custAddr||'',placeholder:t('Address')});
  walk.append(h('label',{class:'fld'},h('span',null,t('Customer name')),fCN),h('label',{class:'fld'},h('span',null,t('Mobile')),fCP),h('label',{class:'fld'},h('span',null,t('Address')),fCA));
  function showParty(){const p=byId('parties',cParty.get());walk.style.display=cParty.get()==='p_walk'?'':'none';if(!p){pInfo.textContent='';return}const b=partyBalance(p.id,null,d.id);pInfo.innerHTML='';pInfo.append([p.phone&&'📞 '+p.phone,p.address&&'📍 '+p.address].filter(Boolean).join('   '),' ',h('span',{class:'badge '+(b>0?'ok':b<0?'bad':'')},t('Current balance')+': '+balTxt(b)));if(num(p.creditLimit)&&b>num(p.creditLimit))pInfo.append(' ',h('span',{class:'badge bad'},t('Credit limit exceeded')))}
  const addP=btn('+',()=>quickParty(K.party,p=>{cParty.set(p.id);showParty();calc()}),'sm',{title:t('Add new party'),tabindex:-1});
  pg.append(h('div',{class:'card'},h('div',{class:'vhead'},
    h('label',{class:'fld'},h('span',null,t('Date')),fDate),h('label',{class:'fld'},h('span',null,(kind==='sale'?t('Invoice No'):t('Voucher No'))),fNo),
    h('label',{class:'fld'},h('span',null,K.party==='customer'?t('Customer'):t('Supplier')),h('div',{style:{display:'flex',gap:'4px'}},cParty.el,addP)),
    DB.outlets.length>1?h('label',{class:'fld'},h('span',null,t('Outlet / Stock Lot')),fOutlet):h('label',{class:'fld'},h('span',null,t('Reference / Site')),fRef)),
    pInfo,walk));
  // items
  const rowsBox=h('tbody');const rows=[];
  const fDisc=numInp(d.discount,{id:'v-disc'}),fCar=numInp(d.carrying,{id:'v-car'}),fLab=numInp(d.labour,{id:'v-lab'}),fPaid=numInp(d.paid,{id:'v-paid'});
  const isP=kind==='purchase';
  const fCT=select([['unit',t('Per unit (Tk/ton, Tk/bag)')],['pct',t('Percent of subtotal (%)')],['fixed',t('Fixed amount')]],d.commType||'unit',{style:'width:auto'});
  const fCR=numInp(d.commRate),tComm=h('div',{class:'val'});
  const fCM=select([['now',t('Adjust now — less from this bill')],['later',t('Receive / adjust later')]],d.commMode||'now');
  const commBox=h('div',{class:'tot',style:{gridColumn:'1/-1',display:isP?'grid':'none',background:'var(--hover)',borderRadius:'10px',padding:'8px 10px',margin:'4px 0'}},
    h('label',{class:'b',style:{color:'var(--pri)'}},'💹 '+t('Company Commission')),h('div'),h('label',null,t('Commission type')),fCT,h('label',null,t('Rate / %  / Amount')),fCR,h('label',null,t('Commission amount')),tComm,h('label',null,t('Settlement')),fCM);
  const commCalc=sub=>{if(!isP)return 0;const r=num(fCR.value);const q=sum(rows,x=>num(x.qtyEl?.value));return r2(fCT.value==='pct'?sub*r/100:fCT.value==='unit'?q*r:r)};
  [fCT,fCM].forEach(x=>x.addEventListener('change',()=>calc()));fCR.addEventListener('input',()=>calc());
  const cAcc=combo({items:accItems,value:d.acc||defAcc(),allowEmpty:false});
  const tRnd=h('div',{class:'val mut'}),tRndL=h('label',null,t('Rounding (±)'));const tSub=h('div',{class:'val'}),tTot=h('div',{class:'big b'}),tPrev=h('div',{class:'val'}),tDue=h('div',{class:'val'}),tNet=h('div',{class:'val'});
  function renum(){rows.forEach((r,i)=>r.sn.textContent=dg(i+1))}
  function addRow(it={},focus){
    const r={pid:it.pid||''};const tr=h('tr');const sn=h('td',{class:'mut'}),stTd=h('td',{class:'r mut'}),unTd=h('td',{class:'mut'}),amTd=h('td',{class:'r b'});
    const qty=numInp(it.qty),rate=numInp(it.rate);
    const cP=combo({items:prodItems,value:r.pid,width:420,onSelect:pid=>{r.pid=pid;const p=byId('products',pid);if(p){const pr=(kind==='sale'||kind==='sret')?p.salePrice:p.purchasePrice;if(num(pr))rate.value=pr}upd()},onEmptyEnter:()=>{if(rows.length>1&&!r.pid&&rows[rows.length-1]===r){fDisc.focus()}else focusNext(cP.el)}});
    rate.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();e.stopPropagation();if(rows[rows.length-1]===r){if(r.pid)addRow({},true);else fDisc.focus()}else focusNext(rate)});
    const del=h('button',{type:'button',class:'btn sm ghost',tabindex:-1,title:t('Remove'),onclick:()=>{tr.remove();rows.splice(rows.indexOf(r),1);if(!rows.length)addRow();renum();calc()}},'✕');
    function upd(){const p=byId('products',r.pid);r.qty=qty.value;r.rate=rate.value;if(p){const s=DB.outlets.length>1?(stockMap(null,fOutlet.value,d.id)[p.id]||0):stockOf(p.id,null,d.id);stTd.textContent=fq(s);stTd.className='r '+((K.stock<0&&s<num(qty.value))?'neg b':'mut');unTd.textContent=unitName(p.unit)}else{stTd.textContent='';unTd.textContent=''}amTd.textContent=fmt(num(qty.value)*num(rate.value));calc()}
    qty.addEventListener('input',upd);rate.addEventListener('input',upd);
    stTd.dataset.l=t('Stock');unTd.dataset.l=t('Unit');amTd.dataset.l=t('Amount');tr.append(sn,h('td',{class:'pcell'},cP.el),stTd,h('td',{style:{width:'110px'},'data-l':t('Qty')},qty),unTd,h('td',{style:{width:'130px'},'data-l':t('Rate')},rate),amTd,h('td',{class:'delc'},del));
    rowsBox.append(tr);Object.assign(r,{tr,sn,qtyEl:qty,rateEl:rate,cP,upd});rows.push(r);renum();upd();if(focus)cP.el.focus();
  }
  /* automatic loading / labour charge from the total weight (kg / ton) and bags */
  const LS=DB.settings;const labOn=()=>!!LS.labourAuto&&(num(LS.labourRate)>0||num(LS.labourBag)>0)&&(kind==='sale'||(kind==='purchase'&&LS.labourPurchase));
  const labAuto=h('input',{type:'checkbox',id:'v-lab-auto'});labAuto.checked=labOn()&&(!old||!num(d.labour)||!!d.labourAuto);const labInfo=h('small',{class:'mut',style:{display:'block',fontSize:'11px'}});
  const weightInfo=()=>{let kg=0,bags=0;for(const r of rows){const p=byId('products',r.pid);if(!p)continue;const u=(unitName(p.unit)||'').toLowerCase(),q=num(r.qtyEl?.value);if(/^(kg|কেজি)$/.test(u))kg+=q;else if(/^(ton|টন)$/.test(u))kg+=q*1000;else if(/^(bag|ব্যাগ)$/.test(u))bags+=q}return{kg,bags}};
  const autoLab=()=>{if(!labOn()){labInfo.textContent='';return}const w=weightInfo();const per=num(LS.labourKg)||(LS.labourPer==='kg'?1:1000);const amt=r2(w.kg/per*num(LS.labourRate)+w.bags*num(LS.labourBag));
    labInfo.textContent=(w.kg?fq(w.kg)+' kg':'')+(w.kg&&w.bags?' + ':'')+(w.bags?fq(w.bags)+' '+t('bags'):'')+(w.kg||w.bags?' → '+fmt(amt):'');if(labAuto.checked)fLab.value=amt||''};
  labAuto.addEventListener('change',()=>{autoLab();calc()});
  function calc(){if(typeof autoLab==='function'&&labAuto.checked)autoLab();const sub=sum(rows,r=>num(r.qtyEl?.value)*num(r.rateEl?.value));const cm=commCalc(sub);tComm.textContent=fmt(cm)+(cm&&fCM.value==='later'?' ('+t('pending')+')':'');const rawT=sub-num(fDisc.value)+num(fCar.value)+num(fLab.value)-(fCM.value==='now'?cm:0);const tot=roundTot(rawT);const rOff=r2(tot-rawT);tRnd.textContent=(rOff>0?'+':'')+fmt(rOff);tRnd.parentNode&&(tRndL.style.display=tRnd.style.display=rOff?'':'none');const prev=cParty.get()?partyBalance(cParty.get(),null,d.id):0;const due=tot-num(fPaid.value);
    tSub.textContent=fmt(sub);tTot.textContent='৳ '+fmt(tot);tPrev.textContent=balTxt(prev,true);tDue.textContent=fmt(due);tDue.className='val '+(due>0.004?'neg':'pos');tNet.textContent=balTxt(prev+K.bal*due,true);return{sub,tot}}
  [fDisc,fCar,fPaid].forEach(x=>x.addEventListener('input',calc));fLab.addEventListener('input',()=>{labAuto.checked=false;calc()});
  (d.items.length?d.items:[{}]).forEach(it=>addRow(it));
  pg.append(h('div',{class:'card',style:{padding:'8px'}},h('div',{class:'tw',style:{maxHeight:'none',overflow:'visible'}},h('table',{class:'tb vitems'},h('thead',null,h('tr',null,['#','Product','Stock','Qty','Unit','Rate','Amount',''].map((x,i)=>h('th',{class:[2,3,5,6].includes(i)?'r':''},t(x))))),rowsBox)),
    h('div',{class:'pa',style:{marginTop:'8px'}},btn('+ '+t('Add Item'),()=>addRow({},true),'sm',{tabindex:-1}),h('span',{class:'hint'},t('Type product name/code/size to search. Enter on Rate adds a new line; Enter on an empty product goes to Discount.')))));
  const fVeh=h('input',{class:'inp',value:d.vehicle||'',placeholder:t('e.g. Truck Dhaka Metro-T 11-2233')}),fDel=h('input',{class:'inp',value:d.delivery||''}),fNote=h('textarea',{class:'inp',rows:2},d.note||'');
  const fullBtn=btn(t('Full'),()=>{fPaid.value=r2(calc().tot);calc();fPaid.focus()},'sm',{tabindex:-1,title:t('Mark as fully paid')});
  const saveBtn=btn('💾 '+t('Save'),()=>doSave(false),'pri',{'data-submit':1}),printBtn=btn('🖨 '+t('Save & Print'),()=>doSave(true),'');
  pg.append(h('div',{class:'card'},h('div',{class:'vfoot'},
    h('div',{class:'fgrid'},h('label',{class:'fld'},h('span',null,t('Vehicle / Truck No')),fVeh),h('label',{class:'fld'},h('span',null,t('Delivery Address')),fDel),DB.outlets.length>1?h('label',{class:'fld'},h('span',null,t('Reference / Site')),fRef):null,h('label',{class:'fld span2'},h('span',null,t('Note')),fNote)),
    h('div',{class:'tot'},h('label',null,t('Subtotal')),tSub,h('label',null,t('Discount (−)')),fDisc,h('label',null,t('Carrying / Transport (+)')),fCar,h('label',null,t('Labour Charge (+)'),labOn()?h('span',{style:{display:'block',fontWeight:'400',fontSize:'11.5px'}},h('label',{style:{cursor:'pointer'}},labAuto,' '+t('Auto')),labInfo):null),fLab,commBox,tRndL,tRnd,h('label',{class:'b'},t('Grand Total')),tTot,
      h('label',null,t('Previous Balance')),tPrev,h('label',null,h('span',null,(K.cash>0?t('Paid / Received'):t('Paid / Refund'))+' ',fullBtn)),fPaid,h('label',null,t('Payment Account')),cAcc.el,h('label',null,t('Due on this bill')),tDue,h('label',{class:'b'},t('Net Balance')),tNet)),
    h('div',{class:'pa',style:{justifyContent:'flex-end',marginTop:'14px'}},h('span',{class:'mut'},'🖨 '+t('Invoice Language')+':'),langSel(DB.settings.invoice.lang,v=>{DB.settings.invoice.lang=v;save()}),btn(t('Cancel'),()=>go('vouchers/'+K.list),'ghost'),printBtn,saveBtn)));
  showParty();calc();
  setTimeout(()=>{(old?fDate:rows[0].cP.el).focus()},60);
  function doSave(print){
    const items=rows.filter(r=>r.pid&&num(r.qtyEl.value)).map(r=>({pid:r.pid,qty:num(r.qtyEl.value),rate:num(r.rateEl.value),amount:r2(num(r.qtyEl.value)*num(r.rateEl.value))}));
    cParty.commit();if(!cParty.get()){toast(t('Please select a party'),'err');cParty.el.focus();return}
    if(!items.length){toast(t('Add at least one item with quantity'),'err');return}
    const no=fNo.value.trim();if(!no){toast(t('Number is required'),'err');return}
    if(DB.vouchers.some(x=>x.kind===kind&&x.no===no&&x.id!==d.id)){toast(t('This number already exists'),'err');fNo.focus();return}
    if(num(fPaid.value)&&!cAcc.get()){toast(t('Select payment account'),'err');return}
    let shortList=[];if(K.stock<0){const sm=stockMap(null,DB.outlets.length>1?fOutlet.value:null,d.id);shortList=items.filter(i=>(sm[i.pid]||0)<i.qty).map(i=>({pid:i.pid,have:r2(sm[i.pid]||0),qty:i.qty}));
      if(shortList.length&&!DB.settings.allowNegative){toast(t('Not enough stock')+': '+pname(shortList[0].pid),'err');return}}
    const sub=sum(items,i=>i.amount);const cm=commCalc(sub);const rawT=r2(sub-num(fDisc.value)+num(fCar.value)+num(fLab.value)-(isP&&fCM.value==='now'?cm:0));const tot=roundTot(rawT);const roundOff=r2(tot-rawT);
    const rec={...d,no,date:fDate.value||today(),partyId:cParty.get(),outletId:fOutlet.value,items,subtotal:r2(sub),discount:num(fDisc.value),carrying:num(fCar.value),labour:num(fLab.value),labourAuto:labAuto.checked,roundOff,commType:isP?fCT.value:'',commRate:isP?num(fCR.value):0,commission:isP?cm:0,commMode:isP?fCM.value:'',total:tot,paid:num(fPaid.value),acc:cAcc.get(),
      vehicle:fVeh.value.trim(),delivery:fDel.value.trim(),ref:fRef.value.trim(),note:fNote.value.trim(),custName:cParty.get()==='p_walk'?fCN.value.trim():'',custPhone:cParty.get()==='p_walk'?fCP.value.trim():'',custAddr:cParty.get()==='p_walk'?fCA.value.trim():'',
      createdAt:d.createdAt||new Date().toISOString(),createdBy:d.createdBy||ME.username,updatedAt:new Date().toISOString(),updatedBy:ME.username};
    if(rec.paid>rec.total+0.004&&!confirm2)return confirmBox(t('Paid amount is more than the bill total. Save anyway?')).then(ok=>{if(ok){confirm2=true;doSave(print)}});
    upsert('vouchers',rec);logAct((old?'Edited ':'Created ')+K.l+' '+rec.no+' ('+fmt(rec.total)+')');toast(t('Saved successfully')+' — '+rec.no);
    if(kind==='sale'&&DB.settings.alertLow!==false){const sm2=stockMap();const lowNow=items.filter(i=>!shortList.some(x=>x.pid===i.pid)&&lowLevel(byId('products',i.pid)||{})>0&&(sm2[i.pid]||0)>=0&&(sm2[i.pid]||0)<lowLevel(byId('products',i.pid)));if(lowNow.length)setTimeout(()=>toast('⚠ '+t('Low stock')+': '+lowNow.map(i=>pname(i.pid)+' — '+fq(sm2[i.pid]||0)+' '+unitName((byId('products',i.pid)||{}).unit)).join(', '),'warn'),1300)}
    if(shortList.length){const msg=shortList.map(x=>pname(x.pid)+' ('+t('stock')+' '+fq(x.have)+', '+t('sold')+' '+fq(x.qty)+')').join(', ');logAct('⚠ '+t('Sold without enough stock')+' — '+rec.no+': '+msg,'alert');setTimeout(()=>toast('⚠ '+t('Sold without enough stock')+': '+msg+' — '+t('see 🔔 Alerts'),'warn'),900);if(typeof drawBell==='function')drawBell()}
    if(print)printVoucher(rec);
    if(old)go('vouchers/'+K.list);else route();
    if(!print&&DB.settings.autoPrintPopup!==false)setTimeout(()=>previewVoucher(rec,{afterSave:true}),120);
  }
  let confirm2=false;
};
function delVoucher(x,after){deleteBox(t('Delete')+' '+x.no+'? '+t('Stock and balances will be updated.')).then(ok=>{if(!ok)return;removeRec('vouchers',x.id);toast(t('Deleted — a copy is kept in Settings → Deleted Data'));after&&after()})}
ROUTES.vouchers=(v,kind)=>{
  const kinds=kind==='ret'?['sret','pret']:[kind];const mod=kind==='ret'?'returns':KIND[kind].mod;if(!guard(v,mod))return;
  const pg=h('div',{class:'page'});v.append(pg);
  const title=kind==='sale'?'Sales List':kind==='purchase'?'Purchase List':'Returns List';
  pg.append(pageHead(t(title),btn('🔎 '+t('Find Invoice'),findInvoice),kind==='sale'?btn('👁 '+t('Sample Invoice'),()=>showSampleInvoice()):null,...kinds.map(k=>can(mod,2)?btn('+ '+t('New')+' '+t(KIND[k].l),()=>go('voucher/'+k),'pri'):null)));
  const dr=dateRange('thisMonth',()=>L.draw());
  const cP=combo({items:partyItemsFor(kind==='purchase'?'supplier':kind==='sale'?'customer':''),ph:t('All parties'),onSelect:()=>L.draw()});cP.el.style.width='240px';
  const st=select([['',t('All')],['due',t('With due')],['paid',t('Fully paid')]],'');st.addEventListener('change',()=>L.draw());
  const cols=[{l:'Date',k:'date',t:'date'},{l:'No',k:'no',f:r=>h('span',null,r.no,r.editCount?h('span',{class:'badge warn',style:{marginLeft:'6px',cursor:'pointer'},title:t('Edit History'),onclick:e=>{e.stopPropagation();showRecHistory('vouchers',r.id)}},'✎ '+dg(r.editCount)):null)},kind==='ret'?{l:'Type',v:r=>t(KIND[r.kind].l)}:null,{l:'Party',v:r=>vParty(r)},{l:'Items',v:r=>r.items.map(i=>pname(i.pid)+' × '+fq(i.qty)).join(', '),cls:'mut'},kind==='purchase'?{l:'Commission',v:r=>r.commission||0,t:'money',tot:1,cls:r=>r.commMode==='later'?'mut':''}:null,kind==='sale'?{l:'Labour',v:r=>num(r.labour),t:'money',tot:1}:null,{l:'Total',k:'total',t:'money',tot:1},{l:'Paid',k:'paid',t:'money',tot:1},{l:'Due',v:r=>r.total-r.paid,t:'money',tot:1,cls:r=>r.total-r.paid>0.004?'neg':''},{l:'By',k:'createdBy',cls:'mut'},
    {l:'Actions',f:r=>h('div',{class:'acts'},btn('👁',()=>previewVoucher(r),'sm ghost',{title:t('View / Print')}),can(mod,3)?btn('✏️',()=>go('voucher/'+r.kind+'/edit/'+r.id),'sm ghost',{title:t('Edit')}):null,can(mod,3)?btn('🗑',()=>delVoucher(r,()=>L.draw()),'sm ghost',{title:t('Delete')}):null)}].filter(Boolean);
  const L=searchList(pg,{rows:()=>DB.vouchers.filter(x=>kinds.includes(x.kind)&&inR(x.date,dr.get())&&(!cP.get()||x.partyId===cP.get())&&(!st.value||(st.value==='due'?x.total-x.paid>0.004:x.total-x.paid<=0.004))).sort((a,b)=>ts(b)<ts(a)?-1:1),cols,
    text:r=>[r.no,vParty(r),r.custPhone,r.vehicle,r.note,...r.items.map(i=>pname(i.pid))].join(' '),top:h('div',{class:'pa'},dr.el,cP.el,st),click:r=>previewVoucher(r),ph:t('Search no, party, product...')});
};

/* ===== INVOICE PRINT ===== */
function invoiceHTML(v,L){
  const S=DB.settings,I=S.invoice;L=L||I.lang;const bd=L==='bn'&&I.bnDigits;
  const lb=(en,bn)=>L==='en'?en:L==='bn'?(bn||en):en+(bn?' / '+bn:'');
  const val=(en,bn)=>L==='bn'?(bn||en):en;
  const F=n=>fmt(n,bd),Q=n=>fq(n,bd),D=d=>fd(d,bd);
  const K=KIND[v.kind];const party=byId('parties',v.partyId)||{};const walk=v.partyId==='p_walk';
  const pn=walk?(v.custName||val(party.name,party.nameBn)):val(party.name,party.nameBn),pp=walk?v.custPhone:party.phone,pa=walk?v.custAddr:party.address;
  const title=v.kind==='sale'?lb(I.title,I.titleBn):v.kind==='purchase'?lb(I.ptitle,I.ptitleBn):v.kind==='sret'?lb('SALES RETURN','বিক্রয় ফেরত'):lb('PURCHASE RETURN','ক্রয় ফেরত');
  const prev=walk?0:balanceBefore(v);const due=r2(v.total-v.paid);const net=r2(prev+K.bal*due);
  const full=v.total>0&&v.paid>=v.total-0.004;
  let seal='';if(I.sealMode!=='off'&&v.paid>0){if(full)seal=val(I.sealText,I.sealTextBn);else if(I.sealMode==='any')seal=val(I.partialText,I.partialTextBn)}
  if(!seal&&I.showDueSeal&&due>0.004)seal=val(I.dueText,I.dueTextBn);
  const NL=r=>r?(L==='bn'?(r.nameBn||r.name):r.name):'';
  const rows=v.items.map((it,i)=>{const p=byId('products',it.pid)||{};const szR=byId('sizes',p.sizeId);const szE=((szR||{}).name||'').toLowerCase();const pn0=(p.name||'').toLowerCase();const at=Object.values(p.attrs||{}).filter(Boolean).filter(x=>!szE.includes(String(x).toLowerCase())&&!pn0.includes(String(x).toLowerCase()));const sub=I.showCatSize?[NL(catOf(p)),NL(szR),...at.map(x=>L==='bn'?toBnName(x):x)].filter(Boolean).filter((x,j,a)=>a.indexOf(x)===j).join(', '):'';
    const pname2=L==='both'&&p.nameBn?`<br><span style="font-weight:600">${esc(p.nameBn)}</span>`:'';
    return `<tr><td>${esc(dg(i+1,bd))}</td>${I.showCode?`<td>${esc(p.code||'')}</td>`:''}<td><b>${esc(val(p.name,p.nameBn)||'?')}</b>${pname2}${sub?`<br><small>${esc(sub)}</small>`:''}</td><td class="r">${esc(Q(it.qty))}</td>${I.showUnit?`<td>${esc(L==='bn'?(byId('units',p.unit)||{}).nameBn||unitName(p.unit):(byId('units',p.unit)||{}).name||'')}</td>`:''}<td class="r">${esc(F(it.rate))}</td><td class="r">${esc(F(it.amount))}</td></tr>`}).join('');
  const sr=(l,x,cls='')=>`<tr class="${cls}"><td>${l}</td><td class="r">${esc(x)}</td></tr>`;
  const words=L==='bn'?wordsBn(v.total):L==='en'?wordsEn(v.total):wordsEn(v.total)+'<br>'+wordsBn(v.total);
  const bizName=L==='bn'?(S.bizNameBn||S.bizName):S.bizName;
  return `<div class="inv" style="--ic:${esc(I.color)};--sc:${esc(I.sealColor)};font-size:${num(I.fontSize)||13}px">
  ${I.watermark?`<div class="inv-wm">${esc(I.watermark)}</div>`:''}
  <div class="inv-h">${I.showLogo&&I.logo?`<img src="${esc(I.logo)}" alt="">`:''}<div class="inv-biz">${printNames(L).h1}${printNames(L).l2}
   ${I.showTagline?`<div>${esc(L==='bn'?S.taglineBn||S.tagline:L==='both'?S.tagline+(S.taglineBn?' | '+S.taglineBn:''):S.tagline)}</div>`:''}
   ${I.showProprietor?`<div>${lb('Proprietor','প্রোপ্রাইটর')}: <b>${esc(L==='bn'?S.proprietorBn||S.proprietor:L==='both'?S.proprietor+(S.proprietorBn?' ('+S.proprietorBn+')':''):S.proprietor)}</b></div>`:''}
   ${I.showAddress&&(S.address||S.addressBn)?`<div>📍 ${esc(L==='bn'?S.addressBn||S.address:S.address||S.addressBn)}</div>`:''}
   ${I.showPhone&&(S.phone||S.phone2)?`<div>📞 ${esc(dg([S.phone,S.phone2].filter(Boolean).join(', '),bd))}</div>`:''}
   ${I.showEmail&&S.email?`<div>✉ ${esc(S.email)}</div>`:''}${(L==='bn'?I.extraBn||I.extra:I.extra)?`<div>${esc(L==='bn'?I.extraBn||I.extra:I.extra)}</div>`:''}</div>${I.showLogo&&I.logo?'<div style="width:110px"></div>':''}</div>
  <div class="inv-title"><span>${title}</span></div>
  <div class="inv-meta"><table><tr><td>${lb(K.party==='customer'?'Customer':'Supplier',K.party==='customer'?'ক্রেতা':'সরবরাহকারী')}:</td><td><b>${esc(pn)}</b></td></tr>${pp?`<tr><td>${lb('Mobile','মোবাইল')}:</td><td>${esc(dg(pp,bd))}</td></tr>`:''}${pa?`<tr><td>${lb('Address','ঠিকানা')}:</td><td>${esc(pa)}</td></tr>`:''}</table>
   <table><tr><td>${lb(v.kind==='sale'?'Invoice No':'Voucher No',v.kind==='sale'?'চালান নং':'ভাউচার নং')}:</td><td><b>${esc(v.no)}</b></td></tr><tr><td>${lb('Date','তারিখ')}:</td><td>${esc(D(v.date))}</td></tr>
   ${(()=>{const o=byId('outlets',v.outletId);return o&&o.kind==='lot'?`<tr><td>${lb('Stock Lot','স্টক লট')}:</td><td><b>${esc(o.name)}</b></td></tr>`:''})()}   ${I.showDelivery&&v.vehicle?`<tr><td>${lb('Vehicle','গাড়ি নং')}:</td><td>${esc(v.vehicle)}</td></tr>`:''}${I.showDelivery&&v.delivery?`<tr><td>${lb('Delivery','ডেলিভারি')}:</td><td>${esc(v.delivery)}</td></tr>`:''}${v.ref?`<tr><td>${lb('Ref','রেফারেন্স')}:</td><td>${esc(v.ref)}</td></tr>`:''}</table></div>
  <table class="inv-t"><thead><tr><th>${lb('SL','ক্রম')}</th>${I.showCode?`<th>${lb('Code','কোড')}</th>`:''}<th>${lb('Description','বিবরণ')}</th><th class="r">${lb('Qty','পরিমাণ')}</th>${I.showUnit?`<th>${lb('Unit','একক')}</th>`:''}<th class="r">${lb('Rate','দর')}</th><th class="r">${lb('Amount','টাকা')}</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="inv-sum"><div class="words">${v.commission&&v.commMode==='later'?`<div style="margin-bottom:4px"><b>${lb('Commission receivable later','পরে প্রাপ্য কমিশন')}:</b> ৳ ${esc(F(v.commission))}</div>`:''}${I.showWords?`<div><b>${lb('In words','কথায়')}:</b> ${esc(words).replace(/&lt;br&gt;/g,'<br>')}</div>`:''}${I.showNote&&v.note?`<div style="margin-top:6px"><b>${lb('Note','নোট')}:</b> ${esc(v.note)}</div>`:''}
    ${(L==='bn'?I.termsBn||I.terms:L==='both'?[I.terms,I.termsBn].filter(Boolean).join('<br>'):I.terms)?`<div class="inv-terms">${L==='both'?[esc(I.terms),esc(I.termsBn)].filter(Boolean).join('<br>'):esc(L==='bn'?I.termsBn||I.terms:I.terms)}</div>`:''}</div>
   <table>${sr(lb('Subtotal','মোট'),F(v.subtotal))}${v.discount?sr(lb('Discount (−)','ছাড় (−)'),F(v.discount)):''}${v.carrying?sr(lb('Carrying (+)','গাড়ি ভাড়া (+)'),F(v.carrying)):''}${v.labour?sr(lb('Labour (+)','লেবার (+)'),F(v.labour)):''}${v.commission&&v.commMode==='now'?sr(lb('Commission (−)','কমিশন (−)'),F(v.commission)):''}${num(v.roundOff)?sr(lb('Rounding (±)','রাউন্ডিং (±)'),(num(v.roundOff)>0?'+':'')+F(v.roundOff)):''}
   ${sr(lb('Grand Total','সর্বমোট'),F(v.total),'gt')}${sr(lb('Paid','পরিশোধ'),F(v.paid))}${sr(lb('Due','বাকি'),F(due))}
   ${I.showPrevDue&&!walk?sr(lb('Previous Balance','পূর্বের জের'),balTxtL(prev,L,bd))+sr('<b>'+lb('Current Balance','বর্তমান জের')+'</b>',balTxtL(net,L,bd),'gt'):''}</table></div>
  ${seal?`<div class="seal">${esc(seal)}${full?`<small>${esc(D(v.date))}</small>`:''}</div>`:''}
  ${I.showSign?`<div class="inv-sign"><div>${esc(val(I.sign1,I.sign1Bn))}</div><div>${esc(val(I.sign2,I.sign2Bn))}</div></div>`:''}
  <div class="inv-foot"><span>${esc(L==='bn'?I.footerBn||I.footer:L==='both'?[I.footer,I.footerBn].filter(Boolean).join(' | '):I.footer)}</span><span>${lb('Prepared by','প্রস্তুতকারী')}: ${esc(v.createdBy||'')}${I.showDeveloper?' • Software by '+esc(S.developer):''}</span></div></div>`;
}
function balTxtL(b,L,bd){b=r2(b);if(Math.abs(b)<0.005)return fmt(0,bd);const dr=L==='bn'?'ডেবিট':'Dr',cr=L==='bn'?'ক্রেডিট':'Cr';return fmt(Math.abs(b),bd)+' '+(b>0?dr:cr)}
function setPaper(p){const map={A4:'@page{size:A4;margin:10mm}',A5:'@page{size:A5;margin:7mm}',Letter:'@page{size:letter;margin:10mm}',Legal:'@page{size:legal;margin:10mm}',POS80:'@page{size:80mm auto;margin:3mm}','A4L':'@page{size:A4 landscape;margin:8mm}'};$('#pageStyle').textContent='@media print{'+(map[p]||map.A4)+'}'}
function doPrint(html,paper){const pa=$('#printArea');pa.innerHTML=html;pa.className=paper==='POS80'?'pos80':'';setPaper(paper||'A4');setTimeout(()=>{try{window.print()}catch(e){toast(t('Printing is not available here'),'err')}},60)}
function printVoucher(v,L){const I=DB.settings.invoice;doPrint(invoiceHTML(v,L||I.lang),I.paper)}
function previewVoucher(v,opt={}){
  PRINT_AS=null;const I=DB.settings.invoice;let L=I.lang;const box=h('div',{class:'inv-prev'});let cur=v;const draw=()=>{box.innerHTML=invoiceHTML(cur,L)};draw();
  const ls=langSel(L,v=>{L=v;draw()});
  let st=null;if(opt.sample){st=select([['full',t('Fully paid')],['part',t('Partly paid')],['none',t('Unpaid')]],'full',{style:'width:auto'});st.addEventListener('change',()=>{cur=sampleVoucher(st.value);draw()})}
  const K=KIND[v.kind];const nh=opt.sample?0:DB.history.filter(x=>x.coll==='vouchers'&&x.rid===v.id).length;
  const pbtn=btn('🖨 '+t('Print'),()=>{if(opt.sample)doPrint(invoiceHTML(cur,L),I.paper);else{printVoucher(v,L);logAct('Printed '+K.l+' '+v.no)}},'pri',{'data-submit':1});
  const m=modal((opt.afterSave?'✅ '+t('Saved')+' — ':'')+(opt.sample?t('Sample Invoice'):t(K.l)+' — '+v.no),h('div',null,opt.afterSave?h('p',{class:'hint'},t('Press Enter or click Print to print now. Press Esc to skip.')):null,opt.sample?h('p',{class:'hint'},'👁 '+t('This is a sample with demo data. Change the look in Settings → Invoice Design.')):null,v.editCount&&!opt.sample?h('p',{class:'hint'},'✎ '+t('Edited')+' '+dg(v.editCount)+' '+t('time(s)')+' — '+t('last by')+' '+(v.editedBy||'')+' • '+(v.editedAt?new Date(v.editedAt).toLocaleString():'')):null,box),
    [h('span',{class:'pa',style:{marginRight:'auto'}},t('Language')+':',ls,st?t('Payment')+':':null,st,DB.settings.bizName2?t('Name')+':':null,DB.settings.bizName2?(()=>{const s=select([['both',t('Both names')],['main',DB.settings.bizName],['second',DB.settings.bizName2]],DB.settings.printNames||'both',{style:'width:auto'});s.addEventListener('change',()=>{PRINT_AS=s.value;draw()});PRINT_AS=s.value;return s})():null),
     opt.sample&&can('settings')?btn('🎨 '+t('Invoice Design'),()=>{m.close();go('settings/invoice')}):null,
     !opt.sample&&nh?btn('🕘 '+t('History')+' ('+dg(nh)+')',()=>showRecHistory('vouchers',v.id)):null,
     !opt.sample&&can(K.mod,3)?btn('✏️ '+t('Edit'),()=>{m.close();go('voucher/'+v.kind+'/edit/'+v.id)}):null,!opt.sample&&can(K.mod,3)?btn('🗑 '+t('Delete'),()=>{m.close();delVoucher(v,()=>route())}):null,
     !opt.sample&&num(v.paid)>0?btn('💵 '+t('Money Receipt'),()=>previewReceipt(voucherReceipt(v))):null,
     pbtn].filter(Boolean),{wide:true,outside:true});
  setTimeout(()=>pbtn.focus(),80);
}
function sampleVoucher(pay='full'){const P=DB.products.filter(p=>p.active!==false).slice(0,3);const items=(P.length?P:[{id:'',name:'Sample Product'}]).map((p,i)=>({pid:p.id,qty:[2000,1500,500][i]||1,rate:[95,96,97][i]||100,amount:([2000,1500,500][i]||1)*([95,96,97][i]||100)}));
  const sub=sum(items,i=>i.amount),tot=sub-500+1200+800;return{id:'sample',kind:'sale',no:(DB.settings.prefix.sale||'INV-')+'00123',date:today(),partyId:'p_walk',custName:isBn()?'নমুনা ক্রেতা':'Sample Customer',custPhone:'01700-000000',custAddr:isBn()?'নমুনা ঠিকানা':'Sample Address, Dhaka',
  items,subtotal:sub,discount:500,carrying:1200,labour:800,total:tot,paid:pay==='full'?tot:pay==='part'?Math.round(tot/2):0,acc:'a_cash',vehicle:'Dhaka Metro-T 11-0000',delivery:'Project site',note:isBn()?'এটি একটি নমুনা চালান':'This is a sample invoice',createdBy:ME?ME.username:''}}
function showSampleInvoice(){previewVoucher(sampleVoucher('full'),{sample:true})}

/* ===== COLLECTION & PAYMENT ===== */
const METHODS=['Cash','Bank Deposit','Cheque','bKash','Nagad','Rocket','Bank Transfer (BEFTN/NPSB)','Other'];
ROUTES.payments=v=>{
  if(!guard(v,'payments'))return;const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead(t('Collection & Payment'),can('payments',2)?btn('💰 '+t('Receive from Customer'),()=>payForm(null,'receive',()=>L.draw()),'pri'):null,can('payments',2)?btn('📤 '+t('Pay to Supplier'),()=>payForm(null,'pay',()=>L.draw())):null));
  const dr=dateRange('thisMonth',()=>L.draw());const ty=select([['',t('All')],['receive',t('Received')],['pay',t('Paid')]],'');ty.addEventListener('change',()=>L.draw());
  const L=searchList(pg,{rows:()=>DB.payments.filter(p=>inR(p.date,dr.get())&&(!ty.value||p.type===ty.value)).sort((a,b)=>ts(b)<ts(a)?-1:1),
    cols:[{l:'Date',k:'date',t:'date'},{l:'No',k:'no'},{l:'Type',v:r=>r.type==='receive'?t('Received'):t('Paid'),cls:r=>r.type==='receive'?'pos':'neg'},{l:'Party',v:r=>partyName(r.partyId)},{l:'Account',v:r=>accName(r.acc)+(r.lotId?' • 📦 '+nm(byId('outlets',r.lotId)||{name:''}):'')},{l:'Method',v:r=>t(r.method||'')},{l:'Received',v:r=>r.type==='receive'?r.amount:0,t:'money',tot:1},{l:'Paid',v:r=>r.type==='pay'?r.amount:0,t:'money',tot:1},{l:'Discount',k:'discount',t:'money',tot:1},{l:'Note',k:'note',cls:'mut'},
      {l:'Actions',f:r=>h('div',{class:'acts'},btn('🖨',()=>previewReceipt(r),'sm ghost',{title:t('Print Receipt')}),can('payments',3)?btn('✏️',()=>payForm(r,r.type,()=>L.draw()),'sm ghost'):null,can('payments',3)?btn('🗑',async()=>{if(await deleteBox(t('Delete this record?'))){removeRec('payments',r.id);L.draw()}},'sm ghost'):null)}],
    text:r=>[r.no,partyName(r.partyId),r.note,r.refNo,accName(r.acc),r.method].join(' '),top:h('div',{class:'pa'},dr.el,ty)});
};
function payForm(rec,type,done,opt){opt=opt||{};
  const d=rec?{...rec}:{id:uid(),type,date:today(),no:nextNo('pay'),partyId:opt.party||'',amount:'',discount:'',acc:opt.acc||defAcc(),method:'Cash',refNo:'',note:'',lotId:opt.lot||''};
  const LOTS=typeof lots==='function'?lots().filter(o=>lotOpen(o)||o.id===d.lotId):[];const fLot=LOTS.length?select([['',t('Main business (no lot)')],...LOTS.map(o=>[o.id,'📦 '+nm(o)])],d.lotId||''):null;
  const fType=select([['receive',t('Receive (from customer)')],['pay',t('Pay (to supplier)')]],d.type);
  const info=h('div',{class:'pinfo'});
  const cP=combo({items:partyItemsFor(''),value:d.partyId,allowEmpty:false,onSelect:()=>sh(),onAdd:can('parties',2)?(n,dn)=>partyAdder(fType.value==='pay'?'supplier':'customer')(n,dn):null,addLabel:'Add new party'});
  const balBox=h('div',{class:'kpis',style:{gridTemplateColumns:'repeat(3,minmax(0,1fr))',margin:'2px 0 0'}});
  const sh=()=>{balBox.innerHTML='';info.textContent='';if(!cP.get()){balBox.append(h('div',{class:'hint',style:{gridColumn:'1/-1'}},t('Type the party name, mobile or area and press Enter to select. Nothing is saved until you press Save.')));return}
    const p=byId('parties',cP.get());const b=partyBalance(cP.get(),null,d.id);const a=num(fAmt.value)+num(fDisc.value);const nb=fType.value==='receive'?b-a:b+a;
    info.textContent=[p.phone&&'📞 '+p.phone,p.address&&'📍 '+p.address].filter(Boolean).join('   ');
    const k=(l,v,c)=>h('div',{class:'kpi noic '+c,style:{padding:'10px 12px'}},h('small',null,t(l)),h('b',{style:{fontSize:'16px'}},v));
    balBox.append(k('Old Balance',balTxt(b),b>0?'c3':'c2'),k(fType.value==='receive'?'This Receipt (−)':'This Payment (+)',tk(a),'c1'),k('New Balance',balTxt(nb),'c4'))};
  const fDate=h('input',{type:'date',class:'inp',value:d.date}),fNo=h('input',{class:'inp',value:d.no}),fAmt=numInp(d.amount),fDisc=numInp(d.discount),cA=combo({items:accItems,value:d.acc,allowEmpty:false}),fM=select(METHODS.map(m=>[m,t(m)]),d.method),fRef=h('input',{class:'inp',value:d.refNo||''}),fNote=h('input',{class:'inp',value:d.note||''});
  const L=(l,e,s)=>h('label',{class:'fld'+(s?' span2':'')},h('span',null,t(l)),e);
  const body=h('div',null,h('div',{class:'fgrid'},L('Type',fType),L('Date',fDate),L('Receipt No',fNo),L('Party',cP.el),h('div',{class:'fld span2'},info,balBox),L('Amount',fAmt),L('Discount / Adjustment',fDisc),L('Account',cA.el),fLot?L('Stock Lot',fLot):null,L('Method',fM),L('Cheque / Txn Ref',fRef),L('Note',fNote,1)));
  [fAmt,fDisc].forEach(x=>x.addEventListener('input',sh));fType.addEventListener('change',sh);sh();
  const save=print=>{cP.commit();if(!cP.get()){toast(t('Please select a party'),'err');return}if(!num(fAmt.value)&&!num(fDisc.value)){toast(t('Enter amount'),'err');fAmt.focus();return}
    const bb=partyBalance(cP.get(),null,d.id);const out={...d,type:fType.value,date:fDate.value||today(),no:fNo.value.trim()||nextNo('pay'),partyId:cP.get(),amount:num(fAmt.value),discount:num(fDisc.value),acc:cA.get(),method:fM.value,refNo:fRef.value.trim(),note:fNote.value.trim(),lotId:fLot?fLot.value:(d.lotId||''),createdAt:d.createdAt||new Date().toISOString(),createdBy:d.createdBy||ME.username};
    upsert('payments',out);logAct((rec?'Edited':'Recorded')+' payment '+out.no+' '+fmt(out.amount));toast(t('Saved successfully'));m.close();done&&done();const rp={...out,balBefore:bb};if(print)printReceipt(rp);else if(DB.settings.autoPrintPopup!==false)setTimeout(()=>previewReceipt(rp,{afterSave:true}),120)};
  const m=modal(t(d.type==='receive'?'Receive from Customer':'Pay to Supplier'),body,[btn(t('Cancel'),()=>m.close(),'ghost'),btn('🖨 '+t('Save & Print'),()=>save(true)),btn('💾 '+t('Save'),()=>save(false),'pri',{'data-submit':1})],{wide:true});
  setTimeout(()=>cP.el.focus(),60);
}
function receiptHTML(p,L){const S=DB.settings,I=S.invoice,R=S.receipt;L=L||R.lang||I.lang;const V=L==='bn'?'bn':'en';const bd=V==='bn'&&I.bnDigits;const lb=(e,b)=>L==='both'?e+(b?' / '+b:''):V==='bn'?(b||e):e;const val=(e,b)=>V==='bn'?(b||e):e;
  const party=byId('parties',p.partyId)||{};const walk=p.partyId==='p_walk';const pn=walk?(p.custName||val(party.name,party.nameBn)):val(party.name,party.nameBn);const ph=walk?p.custPhone:party.phone;const bal=walk?0:(p.balAfter!=null?p.balAfter:partyBalance(p.partyId));const rec=p.type==='receive';
  const title=rec?lb(R.titleR,R.titleRBn):lb(R.titleP,R.titlePBn);const bizName=V==='bn'?(S.bizNameBn||S.bizName):S.bizName;
  const row=(l,v,b)=>`<tr><td style="width:35%">${l}</td><td>${b?'<b>'+v+'</b>':v}</td></tr>`;
  return `<div class="inv" style="--ic:${esc(I.color)};--sc:${esc(I.sealColor)};font-size:${num(R.fontSize)||13}px"><div class="inv-h">${R.showLogo&&I.logo?`<img src="${esc(I.logo)}">`:''}<div class="inv-biz">${printNames(L).h1}${printNames(L).l2}${R.showTagline?`<div>${esc(val(S.tagline,S.taglineBn))}</div>`:''}${R.showProprietor?`<div>${lb('Proprietor','প্রোপ্রাইটর')}: <b>${esc(val(S.proprietor,S.proprietorBn))}</b></div>`:''}
   ${R.showAddress&&(S.address||S.addressBn)?`<div>📍 ${esc(val(S.address,S.addressBn)||S.address)}</div>`:''}${R.showPhone&&(S.phone||S.phone2)?`<div>📞 ${esc(dg([S.phone,S.phone2].filter(Boolean).join(', '),bd))}</div>`:''}${val(R.extra,R.extraBn)?`<div>${esc(val(R.extra,R.extraBn))}</div>`:''}</div>${R.showLogo&&I.logo?'<div style="width:70px"></div>':''}</div>
  <div class="inv-title"><span>${esc(title)}</span></div><div class="inv-meta"><table><tr><td>${lb('Receipt No','রসিদ নং')}:</td><td><b>${esc(p.no)}</b></td></tr>${p.against?`<tr><td>${lb('Against','বাবদ')}:</td><td>${esc(p.against)}</td></tr>`:''}</table><table><tr><td>${lb('Date','তারিখ')}:</td><td>${esc(fd(p.date,bd))}</td></tr></table></div>
  <table class="inv-t"><tbody>${row(esc(rec?lb(R.thanks,R.thanksBn):lb(R.paidTo,R.paidToBn)),`<b>${esc(pn)}</b> ${ph?'('+esc(dg(ph,bd))+')':''}`)}
  ${R.showPrev&&!walk&&p.balBefore!=null?row(lb('Previous Balance','পূর্বের জের'),esc(balTxtL(p.balBefore,V,bd))):''}
  ${row(lb('Amount','টাকার পরিমাণ'),`<b style="font-size:1.25em">৳ ${esc(fmt(p.amount,bd))}</b>`)}
  ${R.showWords?row(lb('In words','কথায়'),esc(L==='both'?wordsEn(p.amount)+' / '+wordsBn(p.amount):V==='bn'?wordsBn(p.amount):wordsEn(p.amount))):''}
  ${p.discount?row(lb('Discount','ছাড়'),esc(fmt(p.discount,bd))):''}${R.showMethod?row(lb('Method','মাধ্যম'),`${esc(V==='bn'?(BN[p.method||'Cash']||p.method):(p.method||'Cash'))} ${p.refNo?'— '+esc(p.refNo):''} (${esc(V==='bn'?((byId('accounts',p.acc)||{}).nameBn||accName(p.acc)):((byId('accounts',p.acc)||{}).name||''))})`):''}${R.showNote&&p.note?row(lb('Note','নোট'),esc(p.note)):''}
  ${R.showAfter&&!walk?row('<b>'+lb('Balance after this','বর্তমান জের')+'</b>',esc(balTxtL(bal,V,bd)),1):''}</tbody></table>
  ${R.showSeal?`<div class="seal">${esc(rec?val(R.sealText,R.sealTextBn):val(R.sealTextP,R.sealTextPBn))}<small>${esc(fd(p.date,bd))}</small></div>`:''}
  ${R.showSign?`<div class="inv-sign"><div>${esc(rec?val(R.sign1R,R.sign1RBn):val(R.sign1P,R.sign1PBn))}</div><div>${esc(val(R.sign2,R.sign2Bn))}</div></div>`:''}<div class="inv-foot"><span>${esc(L==='both'?[R.footer,R.footerBn].filter(Boolean).join(' | '):val(R.footer,R.footerBn))}</span><span>${lb('Prepared by','প্রস্তুতকারী')}: ${esc(p.createdBy||'')}${R.showDeveloper?' • Software by '+esc(S.developer):''}</span></div></div>`}
function sampleReceipt(type='receive'){return{no:(DB.settings.prefix.pay||'MR-')+'00045',date:today(),type,partyId:'p_walk',custName:isBn()?'নমুনা ক্রেতা':'Sample Customer',custPhone:'01700-000000',amount:25000,discount:0,acc:'a_cash',method:'Cash',note:isBn()?'নমুনা':'Sample note',balBefore:60000,balAfter:35000,createdBy:ME?ME.username:''}}
function receiptPaper(){return DB.settings.receipt.paper||'A5'}
function printReceipt(p,L){doPrint(receiptHTML(p,L),receiptPaper());logAct('Printed money receipt '+p.no)}
function langSel(L,onCh){const s=select([['en','English'],['bn','বাংলা'],['both','English + বাংলা']],L,{style:'width:auto'});s.addEventListener('change',()=>onCh(s.value));return s}
function previewReceipt(p,opt={}){let L=DB.settings.receipt.lang||DB.settings.invoice.lang;const box=h('div',{class:'inv-prev'});const draw=()=>{box.innerHTML=receiptHTML(p,L)};draw();
  const pb=btn('🖨 '+t('Print Money Receipt'),()=>printReceipt(p,L),'pri',{'data-submit':1});
  const m=modal((opt.afterSave?'✅ '+t('Saved')+' — ':'')+t(p.type==='receive'?'Money Receipt':'Payment Voucher')+' — '+p.no,h('div',null,opt.afterSave?h('p',{class:'hint'},t('Press Enter or click Print to print the money receipt. Press Esc to skip.')):null,box),
    [h('span',{class:'pa',style:{marginRight:'auto'}},t('Language')+':',langSel(L,v=>{L=v;draw()})),btn(t('Close'),()=>m.close(),'ghost'),pb],{wide:true,outside:true});setTimeout(()=>pb.focus(),80)}
function voucherReceipt(v){const K=KIND[v.kind];return{no:v.no,date:v.date,type:K.cash>0?'receive':'pay',partyId:v.partyId,custName:v.custName,custPhone:v.custPhone,amount:v.paid,acc:v.acc,method:'Cash',against:t(K.l)+' '+v.no+' ('+t('Total')+' ৳'+fmt(v.total)+')',balBefore:v.partyId==='p_walk'?null:balanceBefore(v),createdBy:v.createdBy}}

/* ===== PRODUCTS ===== */
const catItems=()=>DB.categories.map(c=>({v:c.id,l:nm(c)}));
const brandItems=()=>DB.brands.map(c=>({v:c.id,l:nm(c)}));
function productModal(rec,done){
  const d=rec?JSON.parse(JSON.stringify(rec)):{id:uid(),code:'P'+String(DB.products.length+1).padStart(3,'0'),name:'',nameBn:'',catId:'',brandId:'',sizeId:'',unit:'',attrs:{},purchasePrice:0,salePrice:0,reorder:0,openingQty:0,openingRate:0,openingDate:'',active:true};
  const attrBox=h('div',{class:'fgrid c3 span2',style:{gridColumn:'1/-1'}});const attrIn={};
  const cCat=combo({items:catItems,value:d.catId,allowEmpty:false,onSelect:()=>{drawAttrs();if(!cUnit.value){const c=cCat.get();cUnit.value=c==='c_rod'?'un1':c==='c_cem'?'un2':c==='c_snd'||c==='c_stn'?'un4':c==='c_brk'?'un3':cUnit.value}}});
  const cBrand=combo({items:brandItems,value:d.brandId});
  const cSize=combo({items:()=>DB.sizes.filter(s=>!cCat.get()||!s.catId||s.catId===cCat.get()).map(s=>({v:s.id,l:nm(s),s:nm(byId('categories',s.catId))})),value:d.sizeId});
  const cUnit=select([['','—'],...DB.units.map(u=>[u.id,nm(u)])],d.unit);
  function drawAttrs(){attrBox.innerHTML='';const c=byId('categories',cCat.get());const fl=String(c?.fields||'').split(',').map(s=>s.trim()).filter(Boolean);for(const k of fl){attrIn[k]=attrIn[k]||h('input',{class:'inp',value:d.attrs[k]||''});attrBox.append(h('label',{class:'fld'},h('span',null,k),attrIn[k]))}if(fl.length)attrBox.prepend(h('div',{class:'fld',style:{gridColumn:'1/-1',color:'var(--pri)',fontWeight:600}},t('Category specific details')+' — '+nm(c)))}
  drawAttrs();
  const I=(k,ph)=>h('input',{class:'inp',value:d[k]||'',placeholder:ph||''});
  const fCode=I('code'),fName=I('name',t('Leave blank to auto-name from brand + category + size')),fNameBn=I('nameBn'),fBuy=numInp(d.purchasePrice),fSell=numInp(d.salePrice),fRe=numInp(d.reorder),fOq=numInp(d.openingQty),fOr=numInp(d.openingRate),fOd=h('input',{type:'date',class:'inp',value:d.openingDate||''}),fAct=h('input',{type:'checkbox'});fAct.checked=d.active!==false;
  if(!isAdmin()){[fOq,fOr,fOd].forEach(x=>{x.disabled=true;x.title=t('Only admin can change opening balances')})}
  const quick=(coll,label,cmb,extra)=>btn('+',()=>editModal({coll,title:label,fields:[{k:'name',l:'Name',req:1},{k:'nameBn',l:'Name (Bangla)'}],defaults:extra?extra():{}},null,r=>{cmb.set(r.id)}),'sm',{tabindex:-1,title:t('Add new')});
  const L=(l,e,x)=>h('label',{class:'fld'},h('span',null,t(l)),x?h('div',{style:{display:'flex',gap:'4px'}},e,x):e);
  const body=h('div',{class:'fgrid c3'},L('Category *',cCat.el,quick('categories','Category',cCat)),L('Brand / Company',cBrand.el,quick('brands','Brand',cBrand)),L('Size',cSize.el,quick('sizes','Size',cSize,()=>({catId:cCat.get()}))),L('Unit',cUnit),L('Product Code',fCode),L('Reorder Level',fRe),
    h('label',{class:'fld',style:{gridColumn:'span 2'}},h('span',null,t('Product Name')),fName),L('Name (Bangla)',fNameBn),attrBox,
    L('Purchase Price',fBuy),L('Sale Price',fSell),h('label',{class:'fld chk'},fAct,h('span',null,t('Active'))),
    h('div',{class:'fld',style:{gridColumn:'1/-1',color:'var(--pri)',fontWeight:600}},t('Opening Stock')),L('Opening Qty',fOq),L('Opening Rate (cost)',fOr),L('Opening Date',fOd));
  const save=()=>{if(!cCat.get()){toast(t('Category')+' — '+t('is required'),'err');cCat.el.focus();return}const attrs={};for(const k in attrIn)if(attrIn[k].isConnected&&attrIn[k].value.trim())attrs[k]=attrIn[k].value.trim();
    const out={...d,code:fCode.value.trim(),catId:cCat.get(),brandId:cBrand.get(),sizeId:cSize.get(),unit:cUnit.value,attrs,nameBn:fNameBn.value.trim(),purchasePrice:num(fBuy.value),salePrice:num(fSell.value),reorder:num(fRe.value),...(isAdmin()?{openingQty:num(fOq.value),openingRate:num(fOr.value),openingDate:fOd.value}:{openingQty:d.openingQty||0,openingRate:d.openingRate||0,openingDate:d.openingDate||''}),active:fAct.checked};
    out.name=fName.value.trim()||autoName(out);if(!out.nameBn){out.nameBn=toBnName(out.name);if(out.catId==='c_rod'&&!out.nameBn.includes('রড'))out.nameBn+=' রড';if(out.nameBn===out.name)out.nameBn=''}if(DB.products.some(p=>p.id!==out.id&&p.name.toLowerCase()===out.name.toLowerCase())){toast(t('A product with this name already exists'),'err');return}
    upsert('products',out);logAct((rec?'Updated':'Added')+' product '+out.name);toast(t('Saved successfully'));m.close();done&&done(out)};
  const m=modal((rec?t('Edit'):t('Add'))+' — '+t('Product'),body,[btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),save,'pri',{'data-submit':1})],{wide:true});
}
ROUTES.products=v=>{
  if(!guard(v,'products'))return;const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead(t('Products'),can('products',2)?btn('+ '+t('Add Product'),()=>productModal(null,()=>L.draw()),'pri'):null,can('products',2)?btn('📚 '+t('Add Standard List'),async()=>{if(await confirmBox(t('Add any missing standard rods, MS angle / flat / square / round / channel, MS sheets & CI sheets, cement brands, sand, stone and brick? Existing products are not changed.'),t('Add')))  {const n=loadCatalog();save();logAct('Added standard product list ('+n+')');toast(n?t('Added')+': '+dg(n)+' '+t('products'):t('Everything is already in the list'));L.draw()}}):null,btn(t('Categories'),()=>go('settings/categories')),btn(t('Brands'),()=>go('settings/brands')),btn(t('Sizes'),()=>go('settings/sizes'))));
  const cC=combo({items:catItems,ph:t('All categories'),onSelect:()=>L.draw()});cC.el.style.width='200px';
  const L=searchList(pg,{rows:()=>{const sm=stockMap();return DB.products.filter(p=>!cC.get()||p.catId===cC.get()).map(p=>({...p,_st:sm[p.id]||0}))},
    cols:[{l:'Code',k:'code',cls:'mut'},{l:'Product',v:r=>nm(r)},{l:'Category',v:r=>nm(catOf(r))},{l:'Brand',v:r=>nm(byId('brands',r.brandId))},{l:'Size',v:r=>nm(byId('sizes',r.sizeId))},{l:'Details',v:r=>Object.values(r.attrs||{}).join(', '),cls:'mut'},{l:'Unit',v:r=>unitName(r.unit)},{l:'Purchase',k:'purchasePrice',t:'money'},{l:'Sale',k:'salePrice',t:'money'},{l:'Stock',k:'_st',t:'qty',cls:r=>r._st<=num(r.reorder)&&num(r.reorder)?'neg b':'b'},
      {l:'Actions',f:r=>h('div',{class:'acts'},btn('📜',()=>openReport('productHistory',{product:r.id}),'sm ghost',{title:t('Stock History')}),can('products',3)?btn('✏️',()=>productModal(byId('products',r.id),()=>L.draw()),'sm ghost'):null,can('products',3)?btn('🗑',async()=>{if(DB.vouchers.some(x=>x.items.some(i=>i.pid===r.id))){toast(t('This product is used in transactions. Mark it inactive instead.'),'err');return}if(await deleteBox(t('Delete this record?')+' '+r.name)){removeRec('products',r.id);L.draw()}},'sm ghost'):null)}],
    text:r=>[r.code,r.name,r.nameBn,nm(catOf(r)),nm(byId('brands',r.brandId)),nm(byId('sizes',r.sizeId)),...Object.values(r.attrs||{})].join(' '),top:cC.el});
};
ROUTES.stock=v=>{
  if(!guard(v,'inventory'))return;const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead(t('Stock Status'),btn('📑 '+t('Stock Reports'),()=>openReport('stock'))));
  const asof=h('input',{type:'date',class:'inp',value:today()});asof.addEventListener('change',()=>L.draw());
  const cC=combo({items:catItems,ph:t('All categories'),onSelect:()=>L.draw()});cC.el.style.width='200px';
  const fl=select([['',t('All')],['low',t('Low stock')],['neg',t('Negative')],['zero',t('Zero')]],'');fl.addEventListener('change',()=>L.draw());
  const L=searchList(pg,{rows:()=>{const sm=stockMap(asof.value),cm=costMap(asof.value);return DB.products.filter(p=>!cC.get()||p.catId===cC.get()).map(p=>({p,q:sm[p.id]||0,c:cm[p.id]||0})).filter(x=>!fl.value||(fl.value==='low'?num(x.p.reorder)&&x.q<=num(x.p.reorder):fl.value==='neg'?x.q<0:Math.abs(x.q)<1e-9))},
    cols:[{l:'Product',v:r=>nm(r.p)},{l:'Category',v:r=>nm(catOf(r.p))},{l:'Stock',v:r=>r.q,t:'qty',cls:r=>r.q<0||(num(r.p.reorder)&&r.q<=num(r.p.reorder))?'neg b':'b'},{l:'Unit',v:r=>unitName(r.p.unit)},{l:'Avg Cost',v:r=>r.c,t:'money'},{l:'Stock Value',v:r=>r.q*r.c,t:'money',tot:1},{l:'Sale Price',v:r=>r.p.salePrice,t:'money'},{l:'Sale Value',v:r=>r.q*num(r.p.salePrice),t:'money',tot:1},{l:'Reorder',v:r=>r.p.reorder,t:'qty'}],
    text:r=>[r.p.name,r.p.nameBn,r.p.code,nm(catOf(r.p))].join(' '),top:h('div',{class:'pa'},h('span',{class:'mut'},t('As of')),asof,cC.el,fl),click:r=>openReport('productHistory',{product:r.p.id})});
};
ROUTES['opening-stock']=v=>{
  if(!guard(v,'inventory',2)||!adminOnly(v))return;const pg=h('div',{class:'page'});v.append(pg);
  const od=h('input',{type:'date',class:'inp',style:{width:'auto'},value:(DB.products.find(p=>p.openingDate)||{}).openingDate||''});
  pg.append(pageHead(t('Opening Stock'),h('span',{class:'mut'},t('Opening date (for all)')),od,btn('💾 '+t('Save All'),saveAll,'pri',{'data-submit':1})));
  pg.append(h('p',{class:'hint'},t('Enter the stock you had when you started using this software. Press Enter to move down the list.')));
  const q=h('input',{class:'inp search',placeholder:t('Type to search...')});const tb=h('tbody');const ins=[];
  DB.products.forEach(p=>{const a=numInp(p.openingQty),b=numInp(p.openingRate),val=h('td',{class:'r'});const u=()=>val.textContent=fmt(num(a.value)*num(b.value));a.oninput=b.oninput=u;u();const tr=h('tr',null,h('td',null,p.code||''),h('td',null,nm(p),h('br'),h('small',{class:'mut'},prodSub(p))),h('td',null,unitName(p.unit)),h('td',{style:{width:'140px'}},a),h('td',{style:{width:'140px'}},b),val);tr._s=[p.code,p.name,p.nameBn,prodSub(p)].join(' ');tb.append(tr);ins.push({p,a,b,tr})});
  q.addEventListener('input',()=>ins.forEach(x=>x.tr.style.display=matchQ(q.value,x.tr._s)?'':'none'));
  pg.append(h('div',{class:'toolbar no-enter'},q,can('products',2)?btn('+ '+t('Add Product'),()=>productModal(null,()=>route())):null),h('div',{class:'tw'},h('table',{class:'tb'},h('thead',null,h('tr',null,['Code','Product','Unit','Opening Qty','Rate (cost)','Value'].map((x,i)=>h('th',{class:i>2?'r':''},t(x))))),tb)));
  function saveAll(){ins.forEach(x=>{const b=snap(x.p);x.p.openingQty=num(x.a.value);x.p.openingRate=num(x.b.value);x.p.openingDate=od.value;if(b.openingQty!==x.p.openingQty||b.openingRate!==x.p.openingRate||(b.openingDate||'')!==x.p.openingDate)pushHist('products',x.p.id,b,x.p,nm(x.p)+' — '+t('Opening Stock'))});save();logAct('Updated opening stock');toast(t('Opening stock saved'))}
};
ROUTES.adjust=v=>{
  if(!isAdmin()){v.append(h('div',{class:'page'},h('div',{class:'card empty'},'🔒 '+t('Only an administrator can adjust stock.'))));return}const pg=h('div',{class:'page'});v.append(pg);
  const cfg={coll:'adjustments',title:'Stock Adjustment',mod:'inventory',fields:[{k:'date',l:'Date',type:'date',req:1},{k:'pid',l:'Product',type:'combo',items:prodItems,req:1},{k:'qty',l:'Quantity (+ add / − reduce)',type:'number',req:1,help:'Use minus (−) to reduce stock, e.g. -2'},{k:'rate',l:'Rate (optional)',type:'number'},{k:'reason',l:'Reason',type:'select',opts:()=>['Damage','Lost / Shortage','Physical count correction','Gift / Sample','Excess found','Other'].map(x=>[x,t(x)])},{k:'note',l:'Note'}],
    defaults:()=>({date:today(),outletId:'o_main'}),beforeSave:(o,n)=>{if(n){o.createdAt=new Date().toISOString();o.createdBy=ME.username}},validate:o=>!num(o.qty)?t('Quantity cannot be zero'):null,
    cols:[{l:'Date',k:'date',t:'date'},{l:'Product',v:r=>pname(r.pid)},{l:'Qty',k:'qty',t:'qty',cls:r=>r.qty<0?'neg':'pos'},{l:'Reason',v:r=>t(r.reason||'')},{l:'Note',k:'note',cls:'mut'},{l:'By',k:'createdBy',cls:'mut'}]};
  pg.append(pageHead(t('Stock Adjustment')));crudList(pg,cfg);
};

/* ===== PARTIES ===== */
function partyCfg(type){return{coll:'parties',title:type==='supplier'?'Supplier':'Customer',mod:'parties',wide:true,
  fields:[{k:'type',l:'Type',type:'select',opts:[['customer',t('Customer')],['supplier',t('Supplier')],['both',t('Both (Customer & Supplier)')]]},{k:'name',l:'Name',req:1},{k:'nameBn',l:'Name (Bangla)'},{k:'contact',l:'Contact Person'},{k:'phone',l:'Mobile'},{k:'phone2',l:'Other Phone'},{k:'address',l:'Address / Location',span:1},{k:'area',l:'Area / Zone'},{k:'creditLimit',l:'Credit Limit',type:'number'},
    {type:'section',l:'Opening Balance'},{k:'opening',l:'Opening Amount',type:'number'},{k:'openingType',l:'Balance Type',type:'select',opts:[['dr',t('Receivable (they owe us) — Dr')],['cr',t('Payable (we owe them) — Cr')]]},{k:'openingDate',l:'Opening Date',type:'date'},{k:'note',l:'Note',type:'textarea',span:1}],
  defaults:()=>({type,openingType:type==='supplier'?'cr':'dr'}),validate:o=>DB.parties.some(p=>p.id!==o.id&&p.name.toLowerCase()===o.name.toLowerCase()&&p.type===o.type)?t('A party with this name already exists'):null}}
ROUTES.parties=(v,type)=>{
  if(!guard(v,'parties'))return;const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead(t(type==='supplier'?'Suppliers':'Customers')));
  const cfg={...partyCfg(type),filter:p=>p.type===type||p.type==='both',locked:r=>r.id==='p_walk',
    cols:[{l:'Name',v:r=>nm(r)},{l:'Mobile',k:'phone'},{l:'Address',k:'address',cls:'mut'},{l:'Area',k:'area',cls:'mut'},{l:'Balance',v:r=>partyBalance(r.id),t:'bal',tot:1,cls:r=>partyBalance(r.id)>0?'neg b':'b'}],
    extra:r=>[btn('📒',()=>openReport(type==='supplier'?'suppLedger':'custLedger',{party:r.id}),'sm ghost',{title:t('Ledger')}),can('payments',2)?btn('💳',()=>payForm(null,type==='supplier'?'pay':'receive',()=>route()),'sm ghost',{title:t('Payment')}):null],
    inUse:r=>DB.vouchers.some(x=>x.partyId===r.id)||DB.payments.some(x=>x.partyId===r.id)?t('This party has transactions and cannot be deleted.'):null,click:r=>openReport(type==='supplier'?'suppLedger':'custLedger',{party:r.id})};
  crudList(pg,cfg);
};
ROUTES['opening-bal']=v=>{
  if(!guard(v,'parties',2)||!adminOnly(v))return;const pg=h('div',{class:'page'});v.append(pg);const body=h('div');
  pg.append(pageHead(t('Opening Balances'),btn('💾 '+t('Save All'),()=>saveAll(),'pri',{'data-submit':1})));
  pg.append(h('p',{class:'hint'},t('Enter previous dues of customers (receivable) and suppliers (payable) as on your start date.')));
  let ins=[];const od=h('input',{type:'date',class:'inp',style:{width:'auto'},value:(DB.parties.find(p=>p.openingDate)||{}).openingDate||''});
  const draw=type=>{body.innerHTML='';ins=[];const q=h('input',{class:'inp search',placeholder:t('Type to search...')});const tb=h('tbody');
    DB.parties.filter(p=>(p.type===type||p.type==='both')&&p.id!=='p_walk').forEach(p=>{const a=numInp(p.opening),s=select([['dr',t('Receivable (Dr)')],['cr',t('Payable (Cr)')]],p.openingType||(type==='supplier'?'cr':'dr'));const tr=h('tr',null,h('td',null,nm(p)),h('td',null,p.phone||''),h('td',{class:'mut'},p.address||''),h('td',{style:{width:'150px'}},a),h('td',{style:{width:'170px'}},s));tr._s=p.name+' '+(p.nameBn||'')+' '+(p.phone||'');tb.append(tr);ins.push({p,a,s,tr})});
    q.addEventListener('input',()=>ins.forEach(x=>x.tr.style.display=matchQ(q.value,x.tr._s)?'':'none'));
    body.append(h('div',{class:'toolbar no-enter'},q,h('span',{class:'mut'},t('Opening date')),od,can('parties',2)?btn('+ '+t('Add New'),()=>quickParty(type,()=>draw(type))):null),h('div',{class:'tw'},h('table',{class:'tb'},h('thead',null,h('tr',null,['Name','Mobile','Address','Opening Amount','Type'].map(x=>h('th',null,t(x))))),tb)))};
  pg.append(tabs([['customer','Customers'],['supplier','Suppliers']],draw),body);
  function saveAll(){ins.forEach(x=>{const b=snap(x.p);x.p.opening=num(x.a.value);x.p.openingType=x.s.value;x.p.openingDate=od.value;if(num(b.opening)!==x.p.opening||b.openingType!==x.p.openingType||(b.openingDate||'')!==x.p.openingDate)pushHist('parties',x.p.id,b,x.p,nm(x.p)+' — '+t('Opening Balance'))});save();logAct('Updated opening balances');toast(t('Opening balances saved'))}
};
