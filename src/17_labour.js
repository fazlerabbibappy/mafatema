/* ===== LABOUR BILL =====
   Labour charged on sale memos is money owed to the labourers. This keeps the running balance:
   charged on memos (minus returns) − paid to labourers = unpaid labour bill.
   Paying creates an expense under the Labour head from the chosen fund account (so it shows in the cash book). */
function labHead(){let hd=byId('heads','h_labour')||DB.heads.find(x=>x.scope==='outlet'&&!x.sys&&/labou?r|লেবার/i.test(x.name+' '+(x.nameBn||'')));
  if(!hd){hd={id:'h_labour',name:'Labour Bill',nameBn:'লেবার বিল',scope:'outlet'};upsert('heads',hd)}return hd}
function memoKg(v){let kg=0;for(const i of v.items||[]){const p=byId('products',i.pid);if(!p)continue;const u=(unitName(p.unit)||'').toLowerCase(),q=num(i.qty);if(/^(kg|কেজি)$/.test(u))kg+=q;else if(/^(ton|টন)$/.test(u))kg+=q*1000}return r2(kg)}
/* Labour bill is counted from this date (Settings → Loading / Labour); older memos are not counted */
function labFrom(){return DB.settings.labourFrom||'2027-01-01'}
function labRows(r0,r1){r0=r0||'0000';if(r0<labFrom())r0=labFrom();r1=r1||'9999';const R=[];
  for(const v of DB.vouchers){if(!num(v.labour)||v.date<r0||v.date>r1)continue;if(v.kind==='sale')R.push({date:v.date,at:v.createdAt||'',type:'charge',ref:v.no,party:vParty(v),kg:memoKg(v),chg:num(v.labour),paid:0,v});
    else if(v.kind==='sret')R.push({date:v.date,at:v.createdAt||'',type:'return',ref:v.no,party:vParty(v),kg:-memoKg(v),chg:-num(v.labour),paid:0,v})}
  for(const e of DB.expenses){if(!e.labourPay||e.date<r0||e.date>r1)continue;R.push({date:e.date,at:e.createdAt||'',type:'pay',ref:accName(e.acc),party:e.note||'',kg:0,chg:0,paid:num(e.amount),e})}
  return R.sort((a,b)=>a.date===b.date?(a.at<b.at?-1:1):a.date<b.date?-1:1)}
function labTotals(r0,r1){const R=labRows(r0,r1);return{R,chg:r2(sum(R,x=>x.chg)),paid:r2(sum(R,x=>x.paid)),n:R.filter(x=>x.type==='charge').length}}
function labUnpaid(upto){const a=labTotals(null,upto);return r2(a.chg-a.paid)}

function labPayModal(done){if(!can('expenses',2)){toast(t('You do not have access to this section.'),'err');return}
  const due=labUnpaid();const fA=numInp(due>0?due:'');const fAcc=select(fundItemsBal?fundItemsBal().map(x=>[x.v,x.l]):accItems().map(x=>[x.v,x.l]),defAcc());const fD=h('input',{class:'inp',type:'date',value:today()});const fN=h('input',{class:'inp',placeholder:t('e.g. Paid to labour sardar Karim')});
  const L=(l,e)=>h('label',{class:'fld'},h('span',null,t(l)),e);
  const m=modal('👷 '+t('Pay Labour Bill'),h('div',null,h('div',{class:'card lab-due'},h('small',null,t('Unpaid labour bill')),h('b',{class:due>0?'neg':''},tk(due))),
    h('div',{class:'grid2'},L('Amount to pay',fA),L('Pay from (fund account)',fAcc),L('Date',fD),L('Note',fN))),
    [btn(t('Cancel'),()=>m.close(),'ghost'),btn('💵 '+t('Pay'),async()=>{const amt=r2(num(fA.value));if(amt<=0){toast(t('Enter the amount'),'err');fA.focus();return}
      if(!await confirmBox(t('Confirm payment')+': '+tk(amt)+' '+t('labour bill from')+' '+accName(fAcc.value)+'?'+(amt>due+0.5?' ('+t('more than the unpaid amount')+' '+fmt(due)+')':''),t('Yes, pay')))return;
      const hd=labHead();const e={id:uid(),date:fD.value||today(),scope:'outlet',outletId:'o_main',headId:hd.id,amount:amt,acc:fAcc.value,note:(fN.value.trim()||t('Labour bill paid')),labourPay:true};
      upsert('expenses',e);logAct('Labour bill paid '+fmt(amt)+' from '+accName(fAcc.value));m.close();toast('✅ '+t('Labour bill paid')+': '+tk(amt)+' • '+t('Unpaid now')+': '+tk(labUnpaid()));done&&done()},'pri',{'data-submit':1})]);setTimeout(()=>fA.focus(),60)}

function labourBox(){const td=today();const T=labTotals(td,td);const[m0,m1]=presetRange('thisMonth');const M=labTotals(m0,m1);const due=labUnpaid();
  const cell=(l,val,cls,sub)=>h('div',{class:'ob-c'},h('small',null,t(l)),h('b',{class:cls||''},tk(val)),sub?h('small',null,sub):null);
  return h('div',{class:'card ob-card lab-card'},h('div',{class:'ob-h'},h('span',{class:'ob-ic'},'👷'),h('div',null,h('div',{class:'ob-t'},t('Labour Bill')),h('small',{class:'mut'},t('charged on sale memos')+' • '+t('from')+' '+fd(labFrom())))),
    h('div',{class:'ob-grid'},cell('Today',T.chg,'',dg(T.n)+' '+t('memos')),cell('This month',M.chg,'',t('Paid')+' '+fmt(M.paid)),cell('Paid today',T.paid,'neg'),cell('Unpaid',due,due>0.5?'neg b':'pos b')),
    h('div',{class:'pa lab-acts'},can('expenses',2)?btn('💵 '+t('Pay Labour'),()=>labPayModal(()=>route()),'pri'):null,btn('📜 '+t('History'),()=>go('labour'))))}

const LAB_COLS=[{l:'Date',k:'date',t:'date'},{l:'Type',v:r=>t(r.type==='charge'?'Charged on memo':r.type==='return'?'Sales return':'Paid to labour')},{l:'Invoice / Fund',k:'ref'},{l:'Party / Note',k:'party'},{l:'Kg',k:'kg',t:'qty',tot:1},{l:'Labour Charged',k:'chg',t:'money',tot:1},{l:'Paid',k:'paid',t:'money',tot:1,cls:'neg'},{l:'Unpaid (running)',k:'run',t:'money',cls:'b'}];
function labRowsRun(r0,r1){const op=r0&&r0>labFrom()?labUnpaid(prevDay(r0)):0;let run=op;return{op,rows:labRows(r0,r1).map(x=>({...x,run:r2(run+=x.chg-x.paid)}))}}
function prevDay(d){const x=new Date(d+'T00:00:00');x.setDate(x.getDate()-1);return iso(x)}

ROUTES.labour=v=>{if(!guard(v,'sales'))return;const pg=h('div',{class:'page'});v.append(pg);
  const dr=dateRange('thisMonth',()=>draw());const box=h('div');
  pg.append(pageHead('👷 '+t('Labour Bill'),can('expenses',2)?btn('💵 '+t('Pay Labour'),()=>labPayModal(()=>route()),'pri'):null,btn('🖨 '+t('Print'),()=>{const[r0,r1]=dr.get();const X=labRowsRun(r0,r1);printTable(t('Labour Bill'),LAB_COLS,X.rows,dr.label()+' • '+t('Opening unpaid')+': '+fmt(X.op)+' • '+t('Unpaid now')+': '+fmt(labUnpaid()))})),h('div',{class:'card pa'},dr.el),box);
  const draw=()=>{box.innerHTML='';const[r0,r1]=dr.get();const X=labRowsRun(r0,r1);const chg=sum(X.rows,x=>x.chg),paid=sum(X.rows,x=>x.paid);
    box.append(h('div',{class:'st-kpis'},...[['k-op','🏁','Opening unpaid',X.op],['k-in','👷','Labour charged',chg],['k-out','💵','Paid to labour',paid],['k-cl','📌','Unpaid at end',r2(X.op+chg-paid)]].map(([c,i,l,val])=>h('div',{class:'st-k '+c},h('span',{class:'st-ic'},i),h('div',null,h('small',null,t(l)),h('b',null,tk(val)))))),
      h('div',{class:'card'},tbl(LAB_COLS.concat([{l:'',f:r=>r.v?btn('👁',()=>previewVoucher(r.v),'sm ghost'):null}]),X.rows,{empty:t('No labour bill in this period')})))};draw()};
