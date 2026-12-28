/* ===== FUNDS: 1) Fund Accounts (bank + cash)  2) DPS & Fixed Deposits  3) Loans (see LOANS) ===== */
function defAcc(){const id=DB.settings.defaultAcc;const a=id&&byId('accounts',id);if(a&&a.active!==false)return id;const f=DB.accounts.find(x=>x.active!==false)||DB.accounts[0];return f?f.id:'a_cash'}
const accGroup=a=>a&&a.type==='cash'?'cash':'bank';
function setDefaultAcc(id){DB.settings.defaultAcc=id;save();logAct('Default fund account set to '+accName(id));toast('⭐ '+t('Default fund account')+': '+accName(id))}
function accCfg(){return{coll:'accounts',title:'Fund Account',mod:'accounts',wide:true,fields:[
    {k:'type',l:'Account Type',type:'select',opts:[['bank',t('Bank Account')],['cash',t('Cash Account (Cash in Hand / Vault)')]]},
    {k:'name',l:'Account Name',req:1,ph:'e.g. Al-Arafah Islami Bank 5915 / Cash in Hand / Vault'},{k:'nameBn',l:'Name (Bangla)'},
    {k:'bank',l:'Bank Name',ph:'e.g. Al-Arafah Islami Bank'},{k:'accNo',l:'Account No'},{k:'accTitle',l:'Account Title / Holder'},{k:'branch',l:'Branch / Address'},
    {type:'section',l:'Opening Balance'},{k:'opening',l:'Opening Balance',type:'number'},{k:'openingDate',l:'Opening Date',type:'date'},
    {k:'active',l:'Status',type:'select',opts:[['true',t('Active')],['false',t('Closed / Not in use')]]},{k:'note',l:'Note',span:1}],
  defaults:{type:'bank',active:'true'},
  beforeSave:o=>{o.active=String(o.active)!=='false'},
  cols:[{l:'Account',v:r=>nm(r)+(DB.settings.defaultAcc===r.id?' ⭐':'')},{l:'Type',v:r=>accGroup(r)==='cash'?t('Cash'):t('Bank')},{l:'Bank Name',k:'bank'},{l:'Account No',k:'accNo'},{l:'Opening',k:'opening',t:'money'},{l:'Current Balance',v:r=>accBalances()[r.id]||0,t:'money',tot:1,cls:'b'},{l:'Status',v:r=>r.active===false?t('Closed'):t('Active')}],
  extra:r=>[DB.settings.defaultAcc!==r.id&&r.active!==false?btn('⭐ '+t('Make Default'),()=>{setDefaultAcc(r.id);route()},'sm act a-view',{title:t('Set as default fund account')}):null,btn('📒 '+t('Statement'),()=>openReport('cashbook',{account:r.id}),'sm act a-view',{title:t('Fund Statement')})],
  inUse:r=>moneyFlows().some(f=>f.acc===r.id&&f.kind!=='opening')?t('This account has transactions and cannot be deleted.'):null}}
function transferModal(type,done,pre){
  const F=buildForm([{k:'date',l:'Date',type:'date',req:1},...(type!=='deposit'?[{k:'from',l:type==='transfer'?'From Fund':'Withdraw from',type:'combo',items:accItems,req:1}]:[]),...(type!=='withdraw'?[{k:'to',l:type==='transfer'?'To Fund':'Deposit into',type:'combo',items:accItems,req:1}]:[]),{k:'amount',l:'Amount',type:'number',req:1},{k:'note',l:'Note / Purpose',span:1}],{date:today(),from:type==='withdraw'?(pre||defAcc()):pre?'':defAcc(),to:type==='deposit'?(pre||defAcc()):pre||'',...(type==='transfer'&&pre?{from:pre,to:''}:{})});
  const title=type==='transfer'?'Shift Funds (Transfer)':type==='deposit'?'Deposit to Fund':'Withdraw from Fund';
  const bal=()=>accBalances();
  const m=modal(t(title),h('div',null,F.el,h('p',{class:'hint'},type==='transfer'?t('Move money from one fund to another — e.g. cash in hand to bank, or bank to vault. Total funds do not change.'):type==='deposit'?t('Money coming in from outside the business — e.g. proprietor capital.'):t('Money taken out of the business — e.g. proprietor personal use.'))),[btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),async()=>{const o=F.get();if(!o)return;if(type==='transfer'&&o.from===o.to){toast(t('Choose two different accounts'),'err');return}if(!num(o.amount)||num(o.amount)<0){toast(t('Enter amount'),'err');return}
    if(o.from&&num(o.amount)>(bal()[o.from]||0)+0.001&&!(await confirmBox(t('This is more than the balance of')+' '+accName(o.from)+' ('+tk(bal()[o.from]||0)+'). '+t('Save anyway?'))))return;
    upsert('transfers',{id:uid(),type,...o,amount:num(o.amount),createdAt:new Date().toISOString(),createdBy:ME.username});logAct(title+' '+fmt(o.amount)+(o.from?' from '+accName(o.from):'')+(o.to?' to '+accName(o.to):''));toast(t('Saved successfully'));m.close();done&&done()},'pri',{'data-submit':1})]);
}
/* admin-only correction of a fund balance: kept with reason, who, and balance before & after */
function adjustBalModal(accId,done){if(!isAdmin()){toast(t('Only an administrator can adjust a balance.'),'err');return}
  const before=r2(accBalances()[accId]||0);const fA=numInp(''),fD=h('input',{type:'date',class:'inp',value:today()}),fR=h('textarea',{class:'inp',rows:2,placeholder:t('e.g. Bank charge not entered, counted vault cash')}),diff=h('b');
  const upd=()=>{const d=r2(num(fA.value)-before);diff.textContent=(fA.value===''?'—':(d>0?'+':'')+fmt(d));diff.className=d<0?'neg':'pos'};fA.addEventListener('input',upd);upd();
  const L=(l,e)=>h('label',{class:'fld'},h('span',null,t(l)),e);
  const m=modal('⚖ '+t('Adjust Balance')+' — '+accName(accId),h('div',null,h('div',{class:'fgrid'},L('Date',fD),L('Balance now (software)',h('div',{class:'inp',style:{background:'transparent'}},tk(before))),L('Actual balance',fA),L('Difference',h('div',{class:'inp',style:{background:'transparent'}},diff)),h('label',{class:'fld span2'},h('span',null,t('Reason')+' *'),fR)),h('p',{class:'hint'},t('Only administrators can do this. The adjustment is saved with the reason, your name, and the balance before and after.'))),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),()=>{if(fA.value===''){toast(t('Enter the actual balance'),'err');fA.focus();return}const d=r2(num(fA.value)-before);if(!d){toast(t('No difference — nothing to adjust'),'err');return}if(fR.value.trim().length<3){toast(t('Write the reason'),'err');fR.focus();return}
      upsert('transfers',{id:uid(),type:'adjust',date:fD.value||today(),acc:accId,amount:d,before,after:r2(num(fA.value)),reason:fR.value.trim(),note:fR.value.trim(),createdAt:new Date().toISOString(),createdBy:ME.username});
      logAct('Balance adjustment '+accName(accId)+': '+fmt(before)+' → '+fmt(num(fA.value))+' ('+(d>0?'+':'')+fmt(d)+') — '+t('Reason')+': '+fR.value.trim());toast(t('Saved successfully'));m.close();done&&done()},'pri',{'data-submit':1})]);setTimeout(()=>fA.focus(),60)}
const KIND_FLOW={adjust:'Balance Adjustment',opening:'Opening',sale:'Sale',purchase:'Purchase',sret:'Sales Return',pret:'Purchase Return',payment:'Collection / Payment',expense:'Expense / Earning',loan:'Loan',loanpay:'Loan Installment',side:'Side Business',commission:'Commission',transfer:'Shift Funds',deposit:'Deposit',withdraw:'Withdrawal'};
ROUTES.accounts=v=>{
  if(!guard(v,'accounts'))return;const pg=h('div',{class:'page'});v.append(pg);const W=can('accounts',2);
  pg.append(pageHead('🏦 '+t('Fund Accounts'),W?btn('➕ '+t('Deposit'),()=>transferModal('deposit',()=>route()),'pri'):null,W?btn('➖ '+t('Withdraw'),()=>transferModal('withdraw',()=>route())):null,W?btn('🔁 '+t('Shift Funds'),()=>transferModal('transfer',()=>route())):null,btn('📒 '+t('Fund Statement'),()=>openReport('cashbook')),btn('🏛 '+t('DPS & Fixed Deposits'),()=>go('dps')),btn('🤝 '+t('Loans'),()=>go('loans'))));
  const ab=accBalances();const act=DB.accounts.filter(a=>a.active!==false);const tot=g=>sum(act.filter(a=>!g||accGroup(a)===g),a=>ab[a.id]||0);
  pg.append(h('div',{class:'kpis k4'},h('div',{class:'kpi c1'},h('span',{class:'ic'},'💰'),h('small',null,t('Total Funds')),h('b',null,tk(tot()))),h('div',{class:'kpi c4'},h('span',{class:'ic'},'🏦'),h('small',null,'🏦 '+t('In Banks')),h('b',null,tk(tot('bank')))),h('div',{class:'kpi c2'},h('span',{class:'ic'},'💵'),h('small',null,'💵 '+t('Cash in Hand / Vault')),h('b',null,tk(tot('cash')))),h('div',{class:'kpi c3'},h('span',{class:'ic'},'⭐'),h('small',null,'⭐ '+t('Default Fund')),h('b',{style:{fontSize:'15px'}},accName(defAcc())),h('em',null,tk(ab[defAcc()]||0)))));
  const card=a=>h('div',{class:'fund'+(a.id===defAcc()?' def':'')},h('div',{class:'fund-t',onclick:()=>openReport('cashbook',{account:a.id}),title:t('Fund Statement')},h('small',null,(accGroup(a)==='cash'?'💵 ':'🏦 ')+(a.bank||(accGroup(a)==='cash'?t('Cash'):t('Bank')))+(a.id===defAcc()?' • ⭐ '+t('Default'):'')),h('b',null,nm(a)),h('em',null,a.accNo||a.accTitle||''),h('div',{class:'fund-b '+((ab[a.id]||0)<0?'neg':'')},tk(ab[a.id]||0))),
    W?h('div',{class:'fund-a'},btn('➕ '+t('Deposit'),()=>transferModal('deposit',()=>route(),a.id),'sm act a-pay',{title:t('Deposit')}),btn('➖ '+t('Withdraw'),()=>transferModal('withdraw',()=>route(),a.id),'sm act a-del',{title:t('Withdraw')}),btn('🔁 '+t('Shift'),()=>transferModal('transfer',()=>route(),a.id),'sm act a-edit',{title:t('Shift Funds')}),a.id!==defAcc()?btn('⭐',()=>{setDefaultAcc(a.id);route()},'sm act a-view',{title:t('Set as default fund account')}):null,isAdmin()?btn('⚖',()=>adjustBalModal(a.id,()=>route()),'sm act a-view',{title:t('Adjust Balance')}):null):null);
  const grp=(g,l)=>{const L=act.filter(a=>accGroup(a)===g);return h('div',{class:'card'},h('h3',null,t(l)+' ('+dg(L.length)+') — '+tk(tot(g))),L.length?h('div',{class:'funds'},L.map(card)):h('p',{class:'mut'},t('No accounts yet. Use Add New below.')))};
  pg.append(grp('bank','Bank Accounts'),grp('cash','Cash Accounts'));
  const box=h('div');pg.append(tabs([['acc','All Fund Accounts'],['mv','Fund Movements (all in & out)'],['tr','Deposits / Withdrawals / Shifts']],k=>{box.innerHTML='';
    if(k==='acc')crudList(box,accCfg());
    else if(k==='mv'){const cA=combo({items:()=>[{v:'',l:t('All Accounts')},...accItems()],value:'',allowEmpty:true,onSelect:()=>L.draw()});cA.el.style.width='240px';const dr=dateRange('thisMonth',()=>L.draw());
      const rows=()=>{const a=cA.get(),[f,tt]=dr.get();let bal={};const out=[];for(const x of moneyFlows()){bal[x.acc]=(bal[x.acc]||0)+x.inA-x.outA;if(a&&x.acc!==a)continue;if(x.date<f||x.date>tt)continue;out.push({...x,bal:bal[x.acc]})}return out.reverse()};
      const L=searchList(box,{rows,top:h('div',{class:'pa'},cA.el,dr.el),cols:[{l:'Date',k:'date',t:'date'},{l:'Account',v:r=>accName(r.acc)},{l:'Type',v:r=>t(KIND_FLOW[r.kind]||r.kind)},{l:'Details',k:'desc'},{l:'Ref',k:'ref'},{l:'Fund In',k:'inA',t:'money',tot:1,cls:'pos'},{l:'Fund Out',k:'outA',t:'money',tot:1,cls:'neg'},{l:'Balance',k:'bal',t:'money'}],text:r=>[accName(r.acc),r.desc,r.ref,t(KIND_FLOW[r.kind]||'')].join(' ')})}
    else searchList(box,{rows:()=>[...DB.transfers].sort((a,b)=>ts(b)<ts(a)?-1:1),cols:[{l:'Date',k:'date',t:'date'},{l:'Type',v:r=>t(r.type==='transfer'?'Shift Funds':r.type==='deposit'?'Deposit':r.type==='adjust'?'Balance Adjustment':'Withdrawal')},{l:'From',v:r=>accName(r.type==='adjust'?(r.amount<0?r.acc:''):r.from)},{l:'To',v:r=>accName(r.type==='adjust'?(r.amount>0?r.acc:''):r.to)},{l:'Amount',k:'amount',t:'money',tot:1},{l:'Before → After',v:r=>r.type==='adjust'?fmt(r.before)+' → '+fmt(r.after):''},{l:'Note',k:'note'},{l:'By',k:'createdBy'},{l:'Actions',f:r=>can('accounts',3)&&(r.type!=='adjust'||isAdmin())?btn('🗑',async()=>{if(await deleteBox(t('Delete this record?'))){removeRec('transfers',r.id);route()}},'sm ghost'):''}],text:r=>[accName(r.from),accName(r.to),accName(r.acc),r.note].join(' ')})}),box);
};

/* ===== DPS & FIXED DEPOSITS ===== */
const DPS_T={dps:'DPS / Monthly Savings',fdr:'Fixed Deposit (FDR / TDR / MTDR)',inv:'Investment / Share / Other'};
function dpsStatus(d,upto){const E=DB.expenses.filter(e=>e.dpsId===d.id&&(!upto||e.date<=upto));const paid=sum(E.filter(e=>num(e.amount)>0),e=>e.amount),out=-sum(E.filter(e=>num(e.amount)<0),e=>e.amount);
  const M=today().slice(0,7);const paidThisMonth=sum(E.filter(e=>num(e.amount)>0&&String(e.date).slice(0,7)===M),e=>e.amount);
  return{paid:r2(paid),encashed:r2(out),balance:r2(num(d.opening)+paid-out),entries:E,paidThisMonth,dueThisMonth:d.status!=='closed'&&d.type==='dps'&&num(d.installment)>0?Math.max(0,r2(num(d.installment)-paidThisMonth)):0}}
function dpsHeads(){let ch=false;if(!byId('heads','h_dps')){DB.heads.push({id:'h_dps',name:'DPS / Deposit Installment',nameBn:'ডিপিএস / সঞ্চয় কিস্তি',scope:'outlet',sys:true});ch=true}
  if(!byId('heads','h_dps_enc')){DB.heads.push({id:'h_dps_enc',name:'DPS / FDR Encashment',nameBn:'ডিপিএস / এফডিআর নগদায়ন',scope:'outlet',sys:true});ch=true}if(ch)save()}
function dpsName(d){return d?(d.bank?d.bank+' — ':'')+(d.name||d.accNo||''):''}
function dpsCfg(){return{coll:'dps',title:'DPS / Deposit',mod:'accounts',wide:true,fields:[
    {k:'type',l:'Type',type:'select',opts:Object.entries(DPS_T).map(([k,l])=>[k,t(l)])},{k:'bank',l:'Bank / Institution',req:1,ph:'e.g. Rupali Bank'},{k:'name',l:'Scheme / Account Name',req:1,ph:'e.g. Millennium A/C 5900'},{k:'accNo',l:'Account No'},{k:'holder',l:'Account Holder'},
    {k:'installment',l:'Monthly Installment',type:'number'},{k:'payDay',l:'Installment Day of Month',type:'number'},{k:'startDate',l:'Start Date',type:'date'},{k:'maturityDate',l:'Maturity Date',type:'date'},{k:'rate',l:'Profit Rate % (yearly)',type:'number'},{k:'maturityValue',l:'Amount at Maturity',type:'number'},
    {type:'section',l:'Opening Balance'},{k:'opening',l:'Balance deposited so far',type:'number'},{k:'openingDate',l:'Balance as on',type:'date'},
    {k:'status',l:'Status',type:'select',opts:[['active',t('Running')],['matured',t('Matured')],['closed',t('Closed / Encashed')]]},{k:'note',l:'Note',span:1}],
  defaults:()=>({type:'dps',status:'active',openingDate:today()}),
  cols:[{l:'Type',v:r=>t(r.type==='fdr'?'Fixed':r.type==='inv'?'Investment':'DPS')},{l:'Bank / Institution',k:'bank'},{l:'Scheme / Account',v:r=>r.name+(r.accNo&&r.accNo!==r.name?' • '+r.accNo:'')},{l:'Installment',k:'installment',t:'money'},{l:'Maturity',k:'maturityDate',t:'date'},{l:'Paid here',v:r=>dpsStatus(r).paid,t:'money',tot:1},{l:'Balance',v:r=>dpsStatus(r).balance,t:'money',tot:1,cls:'b'},{l:'Due this month',v:r=>dpsStatus(r).dueThisMonth,t:'money',tot:1,cls:r=>dpsStatus(r).dueThisMonth?'neg':''},{l:'Status',v:r=>t(r.status==='closed'?'Closed':r.status==='matured'?'Matured':'Running')}],
  extra:r=>[r.status!=='closed'&&can('accounts',2)?btn('💵 '+t('Pay'),()=>dpsPayModal(r,()=>route()),'sm act a-pay',{title:t('Pay Installment')}):null,btn('📜 '+t('Statement'),()=>dpsDetail(r),'sm act a-view',{title:t('Statement')})],
  inUse:r=>DB.expenses.some(e=>e.dpsId===r.id)?t('This deposit has payments. Delete its payments first, or mark it Closed.'):null,click:r=>dpsDetail(r)}}
function dpsPayModal(d,done,kind){kind=kind||'pay';dpsHeads();
  const F=buildForm([{k:'date',l:'Date',type:'date',req:1},{k:'amount',l:kind==='pay'?'Installment Amount':'Amount Received',type:'number',req:1},{k:'acc',l:kind==='pay'?'Paid from Fund':'Received into Fund',type:'combo',items:accItems,req:1},{k:'note',l:'Note',span:1},...(kind==='enc'?[{k:'close',l:'After this',type:'select',opts:[['closed',t('Close this deposit')],['keep',t('Keep it running (partial withdrawal)')]]}]:[])],{date:today(),amount:kind==='pay'?(num(d.installment)||''):dpsStatus(d).balance,acc:defAcc(),close:'closed'});
  const m=modal((kind==='pay'?t('Pay Installment'):t('Encash / Withdraw'))+' — '+dpsName(d),h('div',null,h('p',{class:'hint'},t('Balance')+': '+tk(dpsStatus(d).balance)+(kind==='pay'?' • '+t('This payment is recorded as an expense (DPS / Deposit Installment) and taken out of the chosen fund.'):' • '+t('This is recorded as an earning (DPS / FDR Encashment) and added to the chosen fund.'))),F.el),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),()=>{const o=F.get();if(!o)return;const a=num(o.amount);if(!(a>0)){toast(t('Enter amount'),'err');return}
      upsert('expenses',{id:uid(),date:o.date,scope:'outlet',outletId:'o_main',headId:kind==='pay'?'h_dps':'h_dps_enc',amount:kind==='pay'?a:-a,acc:o.acc,note:(kind==='pay'?'DPS installment — ':'Encashment — ')+dpsName(d)+(o.note?' — '+o.note:''),dpsId:d.id,src:'dps',createdAt:new Date().toISOString(),createdBy:ME.username});
      if(kind==='enc'&&o.close==='closed')upsert('dps',{...d,status:'closed',closedOn:o.date});
      logAct((kind==='pay'?'DPS installment ':'DPS encashment ')+dpsName(d)+' '+fmt(a));toast(t('Saved successfully'));m.close();done&&done()},'pri',{'data-submit':1})]);
}
function dpsDetail(d){const box=h('div');let mm;const draw=()=>{box.innerHTML='';const s=dpsStatus(d);
  box.append(h('div',{class:'kpis k4'},h('div',{class:'kpi c1'},h('span',{class:'ic'},'📥'),h('small',null,t('Opening Balance')),h('b',null,tk(d.opening)),h('em',null,d.openingDate?fd(d.openingDate):'')),h('div',{class:'kpi c2'},h('span',{class:'ic'},'💵'),h('small',null,t('Paid (this software)')),h('b',null,tk(s.paid))),h('div',{class:'kpi c3'},h('span',{class:'ic'},'🏧'),h('small',null,t('Encashed')),h('b',null,tk(s.encashed))),h('div',{class:'kpi c4'},h('span',{class:'ic'},'📊'),h('small',null,t('Balance')),h('b',null,tk(s.balance)),h('em',null,d.maturityDate?t('Maturity')+': '+fd(d.maturityDate):''))),
    d.note?h('p',{class:'hint'},d.note):null,
    tbl([{l:'Date',k:'date',t:'date'},{l:'Type',v:r=>num(r.amount)>0?t('Installment'):t('Encashment')},{l:'Amount',v:r=>Math.abs(num(r.amount)),t:'money'},{l:'Fund',v:r=>accName(r.acc)},{l:'Note',k:'note'},{l:'Actions',f:r=>can('accounts',3)?btn('🗑',async()=>{if(await deleteBox(t('Delete this record?'))){removeRec('expenses',r.id);draw()}},'sm ghost'):''}],[...s.entries].sort((a,b)=>a.date<b.date?-1:1)))};draw();
  mm=modal(dpsName(d),box,[d.status!=='closed'&&can('accounts',2)?btn('💵 '+t('Pay Installment'),()=>dpsPayModal(d,draw),'pri'):null,can('accounts',2)?btn('🏧 '+t('Encash / Withdraw'),()=>dpsPayModal(d,()=>{d=byId('dps',d.id)||d;draw()},'enc')):null].filter(Boolean),{wide:true})}
ROUTES.dps=v=>{
  if(!guard(v,'accounts'))return;dpsHeads();const pg=h('div',{class:'page'});v.append(pg);
  pg.append(pageHead('🏛 '+t('DPS & Fixed Deposits'),btn('🏦 '+t('Fund Accounts'),()=>go('accounts')),btn('🤝 '+t('Loans'),()=>go('loans'))));
  const run=DB.dps.filter(d=>d.status!=='closed');const S=k=>sum(run.filter(d=>d.type===k),d=>dpsStatus(d).balance);
  pg.append(h('div',{class:'kpis k4'},h('div',{class:'kpi c1'},h('span',{class:'ic'},'🗓'),h('small',null,t('DPS / Monthly Savings')),h('b',null,tk(S('dps')))),h('div',{class:'kpi c4'},h('span',{class:'ic'},'🏛'),h('small',null,t('Fixed Deposits')),h('b',null,tk(S('fdr')))),h('div',{class:'kpi c2'},h('span',{class:'ic'},'📈'),h('small',null,t('Investments / Shares')),h('b',null,tk(S('inv')))),
    h('div',{class:'kpi c3'},h('span',{class:'ic'},'📆'),h('small',null,t('Monthly Installments')),h('b',null,tk(sum(run.filter(d=>d.type==='dps'),d=>d.installment))),h('em',null,t('Due this month')+': '+tk(sum(run,d=>dpsStatus(d).dueThisMonth))))));
  const box=h('div');pg.append(tabs([['dps','DPS / Monthly Savings'],['fdr','Fixed Deposits'],['inv','Investments / Shares'],['all','All'],['pay','Installment Payments']],k=>{box.innerHTML='';
    if(k==='pay')searchList(box,{rows:()=>DB.expenses.filter(e=>e.dpsId).sort((a,b)=>ts(b)<ts(a)?-1:1),cols:[{l:'Date',k:'date',t:'date'},{l:'Deposit',v:r=>dpsName(byId('dps',r.dpsId))},{l:'Type',v:r=>num(r.amount)>0?t('Installment'):t('Encashment')},{l:'Amount',v:r=>num(r.amount),t:'money',tot:1},{l:'Fund',v:r=>accName(r.acc)},{l:'By',k:'createdBy'}],text:r=>dpsName(byId('dps',r.dpsId))+' '+accName(r.acc)});
    else{const c=dpsCfg();if(k==='fdr'||k==='inv')c.cols=c.cols.filter(x=>!['Installment','Paid here','Due this month'].includes(x.l));crudList(box,{...c,filter:d=>k==='all'||d.type===k,defaults:()=>({type:k==='all'?'dps':k,status:'active',openingDate:today()})})}}),box);
};

/* ===== BANKING: one window for deposit to bank / DPS / FDR, withdraw, encash, and loan payment ===== */
const BK_T=[['bank_dep','🏦','Deposit to Bank','Cash in hand / vault → bank account'],['dps_dep','🏛','Deposit to DPS / FDR','From a fund → DPS, FDR or fixed deposit (recorded as expense)'],['bank_wd','🏧','Withdraw from Bank','Bank account → cash in hand / vault'],['dps_enc','💰','Encash DPS / FDR','DPS / FDR money back into a fund'],['loan_pay','🤝','Pay Loan','Loan installment from a fund']];
const bankAccItems=()=>DB.accounts.filter(a=>a.active!==false&&accGroup(a)==='bank').map(a=>({v:a.id,l:nm(a),s:[a.bank,a.accNo,t('Balance')+': '+fmt(accBalances()[a.id]||0)].filter(Boolean).join(' • '),k:[a.bank,a.accNo,a.accTitle].join(' ')}));
const cashAccItems=()=>DB.accounts.filter(a=>a.active!==false&&accGroup(a)==='cash').map(a=>({v:a.id,l:nm(a),s:t('Balance')+': '+fmt(accBalances()[a.id]||0)}));
const fundItemsBal=()=>DB.accounts.filter(a=>a.active!==false).map(a=>({v:a.id,l:nm(a),s:[(accGroup(a)==='cash'?t('Cash'):t('Bank')),a.accNo,t('Balance')+': '+fmt(accBalances()[a.id]||0)].filter(Boolean).join(' • '),k:[a.bank,a.accNo].join(' ')}));
const dpsItems=()=>(DB.dps||[]).filter(d=>d.status!=='closed').map(d=>({v:d.id,l:dpsName(d),s:[t(d.type==='fdr'?'Fixed':d.type==='inv'?'Investment':'DPS'),d.accNo,t('Balance')+': '+fmt(dpsStatus(d).balance),num(d.installment)?t('Installment')+': '+fmt(d.installment):''].filter(Boolean).join(' • '),k:[d.bank,d.name,d.accNo].join(' ')}));
const loanItems=()=>DB.loans.filter(l=>l.kind==='taken'&&loanStatus(l).outstanding>0.005).map(l=>({v:l.id,l:l.name,s:[l.loanNo,t('Outstanding')+': '+fmt(loanStatus(l).outstanding),num(l.installment)?t('Installment')+': '+fmt(l.installment):''].filter(Boolean).join(' • '),k:[l.name,l.loanNo,l.lender].join(' ')}));
function bankingForm(box,type,done){box.innerHTML='';const T=BK_T.find(x=>x[0]===type);
  const fD=h('input',{type:'date',class:'inp',value:today()}),fA=numInp(''),fN=h('input',{class:'inp',placeholder:t('Note (optional)')}),fP=numInp(''),info=h('div',{class:'hint'});
  let from,to;const L=(l,e,c)=>h('label',{class:'fld'+(c?' '+c:'')},h('span',null,t(l)),e);
  const cashDef=(DB.accounts.find(a=>a.id===defAcc()&&accGroup(a)==='cash')||DB.accounts.find(a=>a.active!==false&&accGroup(a)==='cash')||{}).id||'';
  const bankDef=(DB.accounts.find(a=>a.id===defAcc()&&accGroup(a)==='bank')||{}).id||'';
  const upd=()=>{const ab=accBalances();const parts=[];const f=from&&from.get(),tt=to&&to.get();
    if(type==='dps_dep'||type==='dps_enc'){const d=byId('dps',type==='dps_dep'?tt:f);if(d){parts.push(dpsName(d)+': '+tk(dpsStatus(d).balance));if(type==='dps_dep'&&num(d.installment)&&!fA.value)fA.value=d.installment;if(type==='dps_enc'&&!fA.value)fA.value=dpsStatus(d).balance}}
    if(type==='loan_pay'){const l=byId('loans',tt);if(l){parts.push(t('Outstanding')+': '+tk(loanStatus(l).outstanding));if(num(l.installment)&&!fA.value)fA.value=l.installment}}
    for(const id of [f,tt])if(id&&byId('accounts',id))parts.push(accName(id)+': '+tk(ab[id]||0));info.textContent=parts.join('   •   ')};
  const C=(items,val)=>{const c=combo({items,value:val||'',allowEmpty:false,onSelect:()=>{fA.value='';upd()}});c.el.style.width='100%';return c};
  let fields;
  if(type==='bank_dep'){from=C(cashAccItems,cashDef);to=C(bankAccItems,bankDef);fields=[L('From (cash)',from.el),L('To bank account',to.el)]}
  else if(type==='bank_wd'){from=C(bankAccItems,bankDef);to=C(cashAccItems,cashDef);fields=[L('From bank account',from.el),L('To (cash)',to.el)]}
  else if(type==='dps_dep'){from=C(fundItemsBal,defAcc());to=C(dpsItems,'');fields=[L('Pay from fund',from.el),L('To DPS / FDR',to.el)]}
  else if(type==='dps_enc'){from=C(dpsItems,'');to=C(fundItemsBal,defAcc());fields=[L('DPS / FDR',from.el),L('Received into fund',to.el)]}
  else{from=C(fundItemsBal,defAcc());to=C(loanItems,'');fields=[L('Pay from fund',from.el),L('Loan',to.el)]}
  const enc=type==='dps_enc'?select([['closed',t('Close this deposit')],['keep',t('Keep it running (partial withdrawal)')]],'closed'):null;
  box.append(h('div',{class:'card bk-form'},h('h3',null,T[1]+' '+t(T[2])),h('p',{class:'hint'},t(T[3])),
    h('div',{class:'fgrid'},L('Date',fD),...fields,L(type==='loan_pay'?'Principal amount':'Amount',fA),type==='loan_pay'?L('Profit / interest',fP):null,enc?L('After this',enc):null,L('Note',fN,'span2')),info,
    h('div',{class:'pa',style:{justifyContent:'flex-end',marginTop:'12px'}},btn('💾 '+t('Save'),async()=>{
      const f=from.get(),tt=to.get(),a=num(fA.value);if(!f||!tt){toast(t('Choose both accounts'),'err');return}if(!(a>0)&&!(type==='loan_pay'&&num(fP.value)>0)){toast(t('Enter amount'),'err');fA.focus();return}
      const date=fD.value||today(),note=fN.value.trim(),by=ME.username,now=new Date().toISOString();
      if(type==='bank_dep'||type==='bank_wd'){if(f===tt){toast(t('Choose two different accounts'),'err');return}if(a>(accBalances()[f]||0)+0.001&&!(await confirmBox(t('This is more than the balance of')+' '+accName(f)+'. '+t('Save anyway?'))))return;
        upsert('transfers',{id:uid(),type:'transfer',date,from:f,to:tt,amount:a,note:(type==='bank_dep'?'Bank deposit':'Bank withdrawal')+(note?' — '+note:''),banking:type,createdAt:now,createdBy:by});logAct((type==='bank_dep'?'Bank deposit ':'Bank withdrawal ')+fmt(a)+' '+accName(f)+' → '+accName(tt))}
      else if(type==='dps_dep'||type==='dps_enc'){dpsHeads();const d=byId('dps',type==='dps_dep'?tt:f),acc=type==='dps_dep'?f:tt;
        upsert('expenses',{id:uid(),date,scope:'outlet',outletId:'o_main',headId:type==='dps_dep'?'h_dps':'h_dps_enc',amount:type==='dps_dep'?a:-a,acc,note:(type==='dps_dep'?'DPS / FDR deposit — ':'Encashment — ')+dpsName(d)+(note?' — '+note:''),dpsId:d.id,src:'dps',createdAt:now,createdBy:by});
        if(type==='dps_enc'&&enc.value==='closed')upsert('dps',{...d,status:'closed',closedOn:date});logAct((type==='dps_dep'?'DPS / FDR deposit ':'DPS / FDR encashment ')+dpsName(d)+' '+fmt(a))}
      else{const l=byId('loans',tt);upsert('loanPays',{id:uid(),loanId:l.id,date,principal:a,profit:num(fP.value),acc:f,note,createdAt:now,createdBy:by});logAct('Loan payment '+l.name+' '+fmt(a+num(fP.value)))}
      toast(t('Saved successfully'));done&&done()},'pri',{'data-submit':1}))));upd();setTimeout(()=>fA.focus(),50)}
ROUTES.banking=v=>{if(!guard(v,'accounts'))return;const pg=h('div',{class:'page'});v.append(pg);const W=can('accounts',2);
  pg.append(pageHead('🏦 '+t('BANKING'),btn('🏦 '+t('Fund Accounts'),()=>go('accounts')),btn('🏛 '+t('DPS & Fixed Deposits'),()=>go('dps')),btn('🤝 '+t('Loans'),()=>go('loans'))));
  let cur=(location.hash.split('/')[2])||'bank_dep';const fbox=h('div');const tabsEl=h('div',{class:'bk-tabs'});
  const draw=()=>{tabsEl.innerHTML='';BK_T.forEach(([k,ic,l,s])=>tabsEl.append(h('button',{type:'button',class:'bk-t'+(k===cur?' on':''),onclick:()=>{cur=k;draw()}},h('span',{class:'qa-ic'},ic),h('span',{class:'qa-t'},h('b',null,t(l)),h('small',null,t(s))))));if(W)bankingForm(fbox,cur,()=>{route()});else fbox.innerHTML=''};
  pg.append(tabsEl,fbox);draw();
  const R=[...DB.transfers.filter(x=>x.banking).map(x=>({date:x.date,type:x.banking,what:accName(x.from)+' → '+accName(x.to),amount:x.amount,by:x.createdBy,at:x.createdAt})),
    ...DB.expenses.filter(e=>e.dpsId).map(e=>({date:e.date,type:num(e.amount)>0?'dps_dep':'dps_enc',what:dpsName(byId('dps',e.dpsId))+' • '+accName(e.acc),amount:Math.abs(num(e.amount)),by:e.createdBy,at:e.createdAt})),
    ...DB.loanPays.map(p=>({date:p.date,type:'loan_pay',what:((byId('loans',p.loanId)||{}).name||'')+' • '+accName(p.acc),amount:num(p.principal)+num(p.profit),by:p.createdBy,at:p.createdAt}))].sort((a,b)=>(b.date+(b.at||''))<(a.date+(a.at||''))?-1:1);
  const lb=h('div');pg.append(h('h3',{style:{margin:'18px 0 8px'}},'🧾 '+t('Recent banking')),lb);
  searchList(lb,{rows:()=>R,cols:[{l:'Date',k:'date',t:'date'},{l:'Type',v:r=>{const x=BK_T.find(b=>b[0]===r.type);return x?x[1]+' '+t(x[2]):''}},{l:'Details',k:'what'},{l:'Amount',k:'amount',t:'money',tot:1},{l:'By',k:'by'}],text:r=>r.what})};
