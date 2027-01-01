'use strict';
/* =========================================================
   MA-FATEMA ENTERPRISE — Distribution Management System
   Software by FRB
   ========================================================= */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
function h(tag,attrs,...kids){const e=document.createElement(tag);if(attrs)for(const k in attrs){const v=attrs[k];if(v==null||v===false)continue;if(k==='class')e.className=v;else if(k==='html')e.innerHTML=v;else if(k.startsWith('on')&&typeof v==='function')e.addEventListener(k.slice(2),v);else if(k==='style'&&typeof v==='object')Object.assign(e.style,v);else if(k==='value')e.value=v;else e.setAttribute(k,v===true?'':v)}for(const c of kids.flat(9)){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(String(c)))}return e}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>iso(new Date());
const BND='০১২৩৪৫৬৭৮৯';
const num=v=>{if(typeof v==='number')return isFinite(v)?v:0;const n=parseFloat(String(v??'').replace(/,/g,'').replace(/[০-৯]/g,d=>BND.indexOf(d)));return isFinite(n)?n:0};
const r2=n=>Math.round((num(n)+Number.EPSILON)*100)/100;
const sum=(a,f)=>a.reduce((s,x)=>s+num(f?f(x):x),0);

/* ===== STORAGE ===== */
const KEY='mfe_dms_db_v1';
let DB=null,ME=null,MEM={};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return MEM[k]??null}},set(k,v){try{localStorage.setItem(k,v);return true}catch(e){MEM[k]=v;return false}}};
const COLLS=['commAdj','history','trash','users','categories','brands','sizes','units','products','parties','accounts','outlets','heads','expenses','vouchers','payments','adjustments','transfers','staff','loans','loanPays','dps','sideBiz','sideItems','sideTxns','decisions','log'];
function hash(s){let a=0xdeadbeef^31,b=0x41c6ce57^31;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return(b>>>0).toString(16).padStart(8,'0')+(a>>>0).toString(16).padStart(8,'0')}
const pwHash=(u,p)=>hash('mfe|'+u.toLowerCase()+'|'+p);
function seed(){
  const S={ver:1,
  settings:{bizName:'M/S MA-FATEMA ENTERPRISE',bizNameBn:'মেসার্স মা-ফাতেমা এন্টারপ্রাইজ',bizName2:'M/S ABDUL HAKIM',bizName2Bn:'মেসার্স আব্দুল হাকিম',printNames:'both',proprietor:'Abdul Gani (Shahin)',proprietorBn:'আব্দুল গনি (শাহীন)',
    tagline:'Dealer of Rod, Cement & All Kinds of Construction Materials',taglineBn:'রড, সিমেন্ট ও সকল প্রকার নির্মাণ সামগ্রীর পরিবেশক',
    address:'',addressBn:'',phone:'',phone2:'',email:'',lang:'en',theme:'light',bnDigits:true,allowNegative:true,alertNegative:true,alertLow:true,alertKg:500,alertBag:50,autoPrintPopup:true,labourAuto:true,labourPurchase:false,labourRate:500,labourKg:1000,roundTotal:true,labourPer:'ton',labourBag:0,bnFont:'SutonnyOMJ',bnFontCustom:'',bnFontData:'',bnFontScale:108,developer:'FRB',
    prefix:{sale:'INV-',purchase:'PUR-',sret:'SR-',pret:'PR-',pay:'MR-'},
    receipt:{lang:'',paper:'A5',titleR:'MONEY RECEIPT',titleRBn:'মানি রসিদ',titleP:'PAYMENT VOUCHER',titlePBn:'পেমেন্ট ভাউচার',showLogo:true,showTagline:true,showProprietor:true,showAddress:true,showPhone:true,showPrev:true,showAfter:true,showWords:true,showMethod:true,showNote:true,
      showSeal:true,sealText:'RECEIVED',sealTextBn:'গৃহীত',sealTextP:'PAID',sealTextPBn:'পরিশোধিত',showSign:true,sign1R:'Payer Signature',sign1RBn:'প্রদানকারীর স্বাক্ষর',sign1P:'Receiver Signature',sign1PBn:'গ্রহীতার স্বাক্ষর',sign2:'Authorized Signature',sign2Bn:'কর্তৃপক্ষের স্বাক্ষর',
      thanks:'Received with thanks from',thanksBn:'ধন্যবাদের সাথে গ্রহণ করা হলো',paidTo:'Paid to',paidToBn:'প্রাপক',footer:'Thank you.',footerBn:'ধন্যবাদ।',extra:'',extraBn:'',showDeveloper:true,fontSize:13},
    invoice:{lang:'en',title:'INVOICE',titleBn:'বিক্রয় চালান',ptitle:'PURCHASE VOUCHER',ptitleBn:'ক্রয় ভাউচার',color:'#0f766e',logo:'',showLogo:true,showTagline:true,showProprietor:true,showAddress:true,showPhone:true,showEmail:false,
      showCode:false,showCatSize:true,showUnit:true,showPrevDue:true,showWords:true,showDelivery:true,showNote:true,showSign:true,showDeveloper:true,bnDigits:true,
      sealMode:'full',sealText:'PAID',sealTextBn:'পরিশোধিত',partialText:'PARTIALLY PAID',partialTextBn:'আংশিক পরিশোধিত',showDueSeal:false,dueText:'DUE',dueTextBn:'বাকি',sealColor:'#c0392b',
      footer:'Thank you for your business.',footerBn:'আমাদের সাথে ব্যবসা করার জন্য ধন্যবাদ।',terms:'Goods once sold will not be taken back. Please check quantity & quality at delivery.',termsBn:'বিক্রিত মাল ফেরত নেওয়া হয় না। ডেলিভারির সময় পরিমাণ ও মান যাচাই করে নিন।',
      sign1:'Customer Signature',sign1Bn:'ক্রেতার স্বাক্ষর',sign2:'Authorized Signature',sign2Bn:'কর্তৃপক্ষের স্বাক্ষর',extra:'',extraBn:'',watermark:'',paper:'A4',fontSize:13}},
  users:[{id:'u_admin',username:'fazlerabbibappy',name:'Fazle Rabbi Bappy',pw:pwHash('fazlerabbibappy','bappy1234'),role:'admin',perms:{},active:true}],
  categories:[
    {id:'c_rod',name:'Rod (MS Rod)',nameBn:'রড',fields:'Grade, Length (ft), Pcs per Ton'},
    {id:'c_cem',name:'Cement',nameBn:'সিমেন্ট',fields:'Type (OPC/PCC), Bag Weight (kg)'},
    {id:'c_brk',name:'Brick',nameBn:'ইট',fields:'Class'},
    {id:'c_snd',name:'Sand',nameBn:'বালু',fields:'Type (Local/Sylhet), FM'},
    {id:'c_stn',name:'Stone / Khoa',nameBn:'পাথর / খোয়া',fields:'Source'},
    {id:'c_til',name:'Tiles & Sanitary',nameBn:'টাইলস ও স্যানিটারি',fields:'Finish'},
    {id:'c_oth',name:'Others',nameBn:'অন্যান্য',fields:''}],
  brands:['BSRM','AKS','KSRM','GPH Ispat','Rahim Steel','Anwar Ispat','Shah Cement','Bashundhara Cement','Premier Cement','Seven Rings','Crown Cement','Fresh Cement','Local'].map((n,i)=>({id:'b'+i,name:n,nameBn:''})),
  sizes:[...['8mm','10mm','12mm','16mm','20mm','22mm','25mm','32mm'].map(s=>({cat:'c_rod',s})),{cat:'c_cem',s:'50 kg Bag'},{cat:'c_cem',s:'40 kg Bag'},{cat:'c_brk',s:'Standard'},{cat:'c_stn',s:'3/4 inch'},{cat:'c_stn',s:'1/2 inch'},{cat:'c_til',s:'12x12'},{cat:'c_til',s:'16x16'},{cat:'c_til',s:'24x24'}].map((x,i)=>({id:'s'+i,name:x.s,nameBn:'',catId:x.cat})),
  units:[['Ton','টন'],['Kg','কেজি'],['Bag','ব্যাগ'],['Pcs','পিস'],['CFT','সিএফটি'],['Bundle','বান্ডিল'],['Truck','ট্রাক'],['Sft','বর্গফুট'],['Box','বক্স'],['Ltr','লিটার']].map(([n,b],i)=>({id:'un'+i,name:n,nameBn:b})),
  products:[],
  parties:[{id:'p_walk',type:'customer',name:'Walk-in Customer',nameBn:'নগদ ক্রেতা',phone:'',address:'',opening:0,openingType:'dr',openingDate:'',creditLimit:0,note:''}],
  accounts:[{id:'a_cash',name:'Main Outlet Cash',nameBn:'প্রধান আউটলেট ক্যাশ',type:'cash',opening:0,openingDate:'',note:'Brand outlet cash box'},
            {id:'a_aibl',name:'Al-Arafah Islami Bank',nameBn:'আল-আরাফাহ ইসলামী ব্যাংক',type:'bank',accNo:'',branch:'',opening:0,openingDate:'',note:''}],
  outlets:[{id:'o_main',name:'Main Outlet',nameBn:'প্রধান আউটলেট',address:'',phone:''}],
  heads:[['Shop Rent','দোকান ভাড়া'],['Electricity Bill','বিদ্যুৎ বিল'],['Labour / Loading-Unloading','লেবার / লোড-আনলোড'],['Transport / Carrying','পরিবহন / গাড়ি ভাড়া'],['Mobile & Internet','মোবাইল ও ইন্টারনেট'],['Entertainment / Tea','আপ্যায়ন / চা-নাস্তা'],['Office Supplies','অফিস সামগ্রী'],['Repair & Maintenance','মেরামত ও রক্ষণাবেক্ষণ'],['Bank Charges','ব্যাংক চার্জ'],['Donation','দান-সদকা'],['Commission / Other Income','কমিশন / অন্যান্য আয়'],['Miscellaneous','বিবিধ']].map(([n,b],i)=>({id:'h'+i,name:n,nameBn:b,scope:'outlet'})),
  sideBiz:[{id:'sb_stock',name:'Stock Business',nameBn:'স্টক ব্যবসা',acc:'a_aibl',note:''}],
  sideItems:[],sideTxns:[],expenses:[],vouchers:[],payments:[],adjustments:[],transfers:[],staff:[],loans:[],loanPays:[],dps:[],log:[],salary:{}};
  S.heads.push({id:'h_salary',name:'Staff Salary',nameBn:'কর্মচারীর বেতন',scope:'outlet',sys:true});
  S.heads.push({id:'h_sb1',name:'Commission / Charges',nameBn:'কমিশন / চার্জ',scope:'sb_stock'});
  S.heads.push({id:'h_sb2',name:'Other Expense',nameBn:'অন্যান্য খরচ',scope:'sb_stock'});
  const P=(cat,brand,size,unit,attrs)=>({id:uid(),code:'',name:'',nameBn:'',catId:cat,brandId:brand,sizeId:size,unit,attrs:attrs||{},purchasePrice:0,salePrice:0,reorder:0,openingQty:0,openingRate:0,openingDate:'',active:true});
  S.products=[]; /* no sample products: the shop adds its own */
  S.products.forEach((p,i)=>{p.code='P'+String(i+1).padStart(3,'0');p.name=autoName(p,S)});
  return S;
}
function autoName(p,S=DB){const f=(c,id)=>(S[c].find(x=>x.id===id)||{}).name||'';const cat=f('categories',p.catId).replace(/\s*\(.*\)/,'');const g=Object.values(p.attrs||{}).filter(Boolean)[0]||'';const br=f('brands',p.brandId)==='Local'?'':f('brands',p.brandId);const cw=cat.split(/[\s\/]+/)[0].toLowerCase();return [br,br.toLowerCase().includes(cw)?'':cat,g,f('sizes',p.sizeId)].filter(Boolean).join(' ')}
function deepMerge(base,over){for(const k in over){const o=over[k];if(o&&typeof o==='object'&&!Array.isArray(o)&&base[k]&&typeof base[k]==='object'&&!Array.isArray(base[k]))base[k]=deepMerge(base[k],o);else base[k]=o}return base}
function migrate(){COLLS.forEach(c=>{if(!Array.isArray(DB[c]))DB[c]=[]});if(!DB.salary||typeof DB.salary!=='object')DB.salary={};DB.settings=deepMerge(seed().settings,DB.settings||{});if(DB.settings.developer==='Fazle Rabbi Bappy')DB.settings.developer='FRB';if(DB.settings.bizName==='MA-FATEMA ENTERPRISE')DB.settings.bizName='M/S MA-FATEMA ENTERPRISE';if(['এম.এ-ফাতেমা এন্টারপ্রাইজ','মেসার্স এম.এ-ফাতেমা এন্টারপ্রাইজ'].includes(DB.settings.bizNameBn))DB.settings.bizNameBn='মেসার্স মা-ফাতেমা এন্টারপ্রাইজ';if(!DB.heads.find(x=>x.id==='h_salary'))DB.heads.push({id:'h_salary',name:'Staff Salary',nameBn:'কর্মচারীর বেতন',scope:'outlet',sys:true});if(!DB.users.length)DB.users=seed().users}
function loadDB(){let d=null;try{d=JSON.parse(store.get(KEY)||'null')}catch(e){}DB=d||seed();migrate();save()}
let saveWarned=false;
function save(){const ok=store.set(KEY,JSON.stringify(DB));if(!ok&&!saveWarned){saveWarned=true;setTimeout(()=>toast(t('Browser storage is not available here — data will be lost on close. Use Backup regularly.'),'err'),500)}}
const byId=(c,id)=>DB[c].find(x=>x.id===id);
const isBn=()=>DB&&DB.settings.lang==='bn';
function nm(r){if(!r)return'';return isBn()&&r.nameBn?r.nameBn:(r.name||'')}
/* ===== AUDIT: edit history + deleted data ===== */
const TRACK=new Set(['users','categories','brands','sizes','units','products','parties','accounts','outlets','heads','expenses','vouchers','payments','adjustments','transfers','staff','loans','loanPays','dps','sideBiz','sideItems','sideTxns','commAdj']);
const snap=(r,keepPw)=>{const o=JSON.parse(JSON.stringify(r??{}));if(!keepPw)delete o.pw;return o};
function pushHist(coll,rid,before,after,label){DB.history.unshift({id:uid(),coll,rid,at:new Date().toISOString(),by:ME?ME.username:'-',before:snap(before),after:snap(after),label:label||''});if(DB.history.length>4000)DB.history.length=4000}
function pushTrash(coll,rec,label){DB.trash.unshift({id:uid(),coll,rec:snap(rec,true),at:new Date().toISOString(),by:ME?ME.username:'-',label:label||'',reason:DEL_REASON||''});if(DB.trash.length>3000)DB.trash.length=3000}
function upsert(c,rec){const i=DB[c].findIndex(x=>x.id===rec.id);
  if(i>=0){const old=DB[c][i];if(TRACK.has(c)&&old!==rec){const a=snap(old),b=snap(rec);['editCount','editedBy','editedAt','updatedAt','updatedBy'].forEach(k=>{delete a[k];delete b[k]});if(JSON.stringify(a)!==JSON.stringify(b)){rec.editCount=(old.editCount||0)+1;rec.editedBy=ME?ME.username:'';rec.editedAt=new Date().toISOString();pushHist(c,rec.id,old,rec,recLabel(c,rec))}}DB[c][i]=rec}
  else{if(typeof decideUndo==='function')decideUndo(c,rec);if(TRACK.has(c)&&!rec.createdAt){rec.createdAt=new Date().toISOString();rec.createdBy=rec.createdBy||(ME?ME.username:'')}DB[c].push(rec)}save()}
let DEL_REASON='';
function removeRec(c,id){const old=DB[c].find(x=>x.id===id);if(old&&typeof decideOnDelete==='function')decideOnDelete(c,old);if(old&&TRACK.has(c))pushTrash(c,old,recLabel(c,old));DB[c]=DB[c].filter(x=>x.id!==id);if(old)logAct('Deleted '+(typeof COLL_L!=='undefined'&&COLL_L[c]||c)+': '+recLabel(c,old)+(DEL_REASON?' — '+t('Reason')+': '+DEL_REASON:''),'delete');else save()}
function logType(a){a=String(a);if(/^(Created|Added|Recorded)/i.test(a))return'create';if(/^(Edited|Updated|Changed|Saved)/i.test(a))return'edit';if(/^(Deleted|Cleared|Permanently|Factory)/i.test(a))return'delete';if(/^Restored/i.test(a))return'restore';if(/^Logged/i.test(a))return'login';if(/^Print/i.test(a))return'print';return'other'}
function logAct(a,type){DB.log.unshift({id:uid(),t:new Date().toISOString(),u:ME?ME.username:'-',a,type:type||logType(a)});if(DB.log.length>6000)DB.log.length=6000;save()}

/* ===== I18N / FORMAT ===== */
function t(s){return isBn()?(BN[s]||s):s}
function dg(s,force){const b=force===undefined?(isBn()&&DB.settings.bnDigits):force;return b?String(s).replace(/[0-9]/g,d=>BND[d]):String(s)}
function grp(i){const l=i.slice(-3),r=i.slice(0,-3);return r?r.replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+l:l}
function fmt(n,bd){n=r2(n);const s=Math.abs(n).toFixed(2).split('.');return dg((n<0?'-':'')+grp(s[0])+'.'+s[1],bd)}
function fq(n,bd){n=Math.round(num(n)*1000)/1000;const s=String(Math.abs(n)).split('.');return dg((n<0?'-':'')+grp(s[0])+(s[1]?'.'+s[1]:''),bd)}
function fd(d,bd){if(!d||d.length<10)return d||'';return dg(d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4),bd)}
const tk=n=>'৳\u00a0'+fmt(n);
function balTxt(b,short){b=r2(b);if(Math.abs(b)<0.005)return fmt(0);return fmt(Math.abs(b))+' '+(b>0?t('Dr'):t('Cr'))+(short?'':' ('+(b>0?t('Receivable'):t('Payable'))+')')}
/* green for money coming in / receivable (Dr), red for money going out / payable (Cr) */
function drcr(str){const s=String(str??'');const D=t('Dr'),C=t('Cr');const re=new RegExp('([-\\d,.\u09E6-\u09EF]+\\s(?:'+D+'|'+C+'|Dr|Cr)(?![A-Za-z])(?:\\s\\([^)]*\\))?)','g');if(!re.test(s))return s;re.lastIndex=0;
  const f=document.createDocumentFragment();let last=0,m;while((m=re.exec(s))){f.append(s.slice(last,m.index));const isCr=new RegExp('\\s('+C+'|Cr)(?![A-Za-z])').test(m[0]);f.append(h('b',{class:isCr?'neg':'pos'},m[0]));last=m.index+m[0].length}f.append(s.slice(last));return f}
const IN_RE=/receiv|received|collect|fund in|profit|deposit|income|earning|sales|পাওনা|জমা|আদায়/i,OUT_RE=/payable|due|outstanding|fund out|expense|loss|withdraw|purchase|loan|দেনা|বাকি|খরচ/i;
function autoCls(c,v){if(!isNumCol(c)||c.f)return'';const n=num(v);if(c.t==='bal')return n>0.004?'pos':n<-0.004?'neg':'';if(c.t!=='money'||Math.abs(n)<0.005)return'';if(n<0)return'neg';const l=String(c.l||'');if(/balance|opening|rate|price|cost|amount|value|total|subtotal|installment/i.test(l)&&!/due|payable|receiv|outstanding/i.test(l))return'';return OUT_RE.test(l)?'neg':IN_RE.test(l)||/paid/i.test(l)?'pos':''}
/* number to words — English (Lakh/Crore) */
const ONES=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const w99=n=>n<20?ONES[n]:TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');
function wEn(n){n=Math.floor(n);if(!n)return'Zero';const o=[];const cr=Math.floor(n/1e7);n%=1e7;if(cr)o.push(wEn(cr)+' Crore');const l=Math.floor(n/1e5);n%=1e5;if(l)o.push(w99(l)+' Lakh');const th=Math.floor(n/1000);n%=1000;if(th)o.push(w99(th)+' Thousand');const hu=Math.floor(n/100);n%=100;if(hu)o.push(ONES[hu]+' Hundred');if(n)o.push(w99(n));return o.join(' ')}
function wordsEn(a){a=Math.abs(r2(a));const tkv=Math.floor(a),p=Math.round((a-tkv)*100);return wEn(tkv)+' Taka'+(p?' and '+w99(p)+' Paisa':'')+' Only'}
const B100='শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আঠাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'.split(' ');
function wBn(n){n=Math.floor(n);if(!n)return B100[0];const o=[];const cr=Math.floor(n/1e7);n%=1e7;if(cr)o.push(wBn(cr)+' কোটি');const l=Math.floor(n/1e5);n%=1e5;if(l)o.push(B100[l]+' লক্ষ');const th=Math.floor(n/1000);n%=1000;if(th)o.push(B100[th]+' হাজার');const hu=Math.floor(n/100);n%=100;if(hu)o.push(B100[hu]+' শত');if(n)o.push(B100[n]);return o.join(' ')}
function wordsBn(a){a=Math.abs(r2(a));const tkv=Math.floor(a),p=Math.round((a-tkv)*100);return wBn(tkv)+' টাকা'+(p?' '+B100[p]+' পয়সা':'')+' মাত্র'}

/* ===== UI PRIMITIVES ===== */
function toast(msg,type='ok'){const el=h('div',{class:'toast '+type},msg);$('#toasts').append(el);setTimeout(()=>el.remove(),type==='warn'?7000:3400)}
function btn(label,onclick,cls='',attrs={}){return h('button',{type:'button',class:'btn '+cls,onclick,...attrs},label)}
function select(opts,val,attrs={}){const s=h('select',{class:'inp',...attrs},opts.map(([v,l])=>h('option',{value:v},l)));s.value=val??(opts[0]?opts[0][0]:'');return s}
function numInp(v,attrs={}){return h('input',{class:'inp r',inputmode:'decimal',value:(v===0||v==null||v==='')?'':v,autocomplete:'off',...attrs})}
function modal(title,body,buttons=[],opt={}){
  const ov=h('div',{class:'ov'});
  const close=()=>{closeCombos();ov.remove();document.removeEventListener('keydown',onEsc);opt.onClose&&opt.onClose()};
  const onEsc=e=>{if(e.key==='Escape'&&$$('.ov').pop()===ov){e.preventDefault();close()}};
  const m=h('div',{class:'modal'+(opt.wide?' wide':'')+(opt.xl?' xl':'')},h('div',{class:'mh'},h('b',null,title),h('button',{class:'x',type:'button',onclick:close,title:'Esc'},'×')),h('div',{class:'mb'},body),buttons.length?h('div',{class:'mf'},buttons):null);
  ov.append(m);ov.addEventListener('mousedown',e=>{if(e.target===ov&&opt.outside)close()});document.body.append(ov);document.addEventListener('keydown',onEsc);
  setTimeout(()=>{const f=focusables(m.querySelector('.mb'))[0];f&&f.focus()},40);
  return{close,el:m};
}
function confirmBox(msg,yes){return new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;m.close();res(v)};const m=modal(t('Please confirm'),h('p',null,msg),[btn(t('Cancel'),()=>fin(false),'ghost'),btn(yes||t('Yes, continue'),()=>fin(true),'danger',{'data-submit':1})],{onClose:()=>{if(!done){done=true;res(false)}}});setTimeout(()=>m.el.querySelector('.danger').focus(),60)})}

/* delete needs a typed reason + the word "delete"; the reason is kept in Deleted Data and the Activity Log */
function deleteBox(msg){return new Promise(res=>{let done=false;const rs=h('textarea',{class:'inp',rows:2,placeholder:t('Why are you deleting this?')}),cf=h('input',{class:'inp',autocomplete:'off',placeholder:'delete'});
  const fin=v=>{if(done)return;if(v){const r=rs.value.trim();if(r.length<3){toast(t('Write the reason for deleting'),'err');rs.focus();return}if(cf.value.trim().toLowerCase()!=='delete'){toast(t('Type the word delete to confirm'),'err');cf.focus();return}DEL_REASON=r;setTimeout(()=>{DEL_REASON=''},1500)}done=true;m.close();res(v)};
  const m=modal('🗑 '+t('Delete'),h('div',null,h('p',null,msg),h('label',{class:'fld'},h('span',null,t('Reason')+' *'),rs),h('label',{class:'fld'},h('span',null,t('Type the word delete to confirm')+' *'),cf),h('p',{class:'hint'},t('A copy is kept in Settings → Deleted Data with your name, the time and this reason.'))),[btn(t('Cancel'),()=>fin(false),'ghost'),btn('🗑 '+t('Delete'),()=>fin(true),'danger',{'data-submit':1})],{onClose:()=>{if(!done){done=true;res(false)}}});setTimeout(()=>rs.focus(),60)})}

/* ===== TYPE-TO-SEARCH COMBO ===== */
let OPEN_COMBO=null;
function closeCombos(){if(OPEN_COMBO)OPEN_COMBO.hide()}
addEventListener('scroll',e=>{if(OPEN_COMBO&&!(e.target.classList&&e.target.classList.contains('combo-dd')))closeCombos()},true);
addEventListener('resize',closeCombos);
function combo({items,value='',ph,onSelect,allowEmpty=true,cls='',onEmptyEnter,width,onAdd,addLabel}){
  const inp=h('input',{class:'inp combo-in '+cls,placeholder:ph||t('Type to search...'),autocomplete:'off',spellcheck:'false'});
  const dd=h('div',{class:'combo-dd'});
  let cur=value||'',list=[],hi=0,nav=false;
  const lab=v=>{if(!v)return'';const it=items().find(x=>x.v===v);return it?it.l:''};
  inp.value=lab(cur);inp.dataset.v=cur;
  function render(q){const toks=String(q||'').toLowerCase().split(/\s+/).filter(Boolean);list=items().filter(it=>{const s=(it.l+' '+(it.s||'')+' '+(it.k||'')).toLowerCase();return toks.every(x=>s.includes(x))}).slice(0,100);const qq=String(q||'').trim();if(onAdd&&qq&&!list.some(x=>String(x.l).toLowerCase().split(' — ')[0]===qq.toLowerCase()))list.push({v:'',add:qq,l:'➕ '+t(addLabel||'Add new')+': “'+qq+'”'});hi=q?0:Math.max(0,list.findIndex(x=>x.v===cur));dd.innerHTML='';if(!list.length)dd.append(h('div',{class:'cd-empty'},t('No match')));list.forEach((it,i)=>dd.append(h('div',{class:'cd-it'+(it.add?' cd-add':'')+(i===hi?' hi':''),onmousedown:e=>{e.preventDefault();pick(i);if(!it.add)focusNext(inp)}},h('div',null,it.l),it.s?h('small',null,drcr(it.s)):null)))}
  function show(){if(OPEN_COMBO&&OPEN_COMBO!==api)OPEN_COMBO.hide();document.body.append(dd);const r=inp.getBoundingClientRect();dd.style.left=Math.max(4,Math.min(r.left,innerWidth-Math.max(r.width,width||280)-6))+'px';dd.style.width=Math.max(r.width,width||280)+'px';const below=innerHeight-r.bottom;if(below<230&&r.top>below){dd.style.top='';dd.style.bottom=(innerHeight-r.top+2)+'px'}else{dd.style.bottom='';dd.style.top=(r.bottom+2)+'px'}dd.style.display='block';OPEN_COMBO=api;const e=dd.children[hi];e&&e.scrollIntoView({block:'nearest'})}
  function hide(){dd.style.display='none';dd.remove();if(OPEN_COMBO===api)OPEN_COMBO=null;nav=false}
  const isOpen=()=>dd.isConnected&&dd.style.display==='block';
  function pick(i){const it=list[i];if(!it)return;if(it.add){hide();inp.value=lab(cur);onAdd(it.add,v=>{if(!v)return;cur=v;inp.value=lab(v);inp.dataset.v=v;onSelect&&onSelect(v,items().find(x=>x.v===v));setTimeout(()=>focusNext(inp),50)});return}cur=it.v;inp.value=it.l;inp.dataset.v=cur;hide();onSelect&&onSelect(cur,it)}
  function hl(){[...dd.children].forEach((e,i)=>e.classList.toggle('hi',i===hi));const e=dd.children[hi];e&&e.scrollIntoView({block:'nearest'})}
  let justF=false;inp.addEventListener('focus',()=>{try{inp.select()}catch(e){}justF=true});inp.addEventListener('mouseup',e=>{if(justF){e.preventDefault();justF=false}});inp.addEventListener('keydown',()=>{justF=false},true);
  inp.addEventListener('input',()=>{render(inp.value);show()});
  inp.addEventListener('mousedown',()=>{if(!isOpen()){render('');setTimeout(show,0);nav=true}});
  inp.addEventListener('keydown',e=>{
    const open=isOpen();
    if(e.key==='ArrowDown'){e.preventDefault();if(!open){render('');show();nav=true;return}hi=Math.min(hi+1,list.length-1);nav=true;hl()}
    else if(e.key==='ArrowUp'){e.preventDefault();if(open){hi=Math.max(hi-1,0);nav=true;hl()}}
    else if(e.key==='Escape'){if(open){e.preventDefault();e.stopPropagation();hide();inp.value=lab(cur)}}
    else if(e.key==='Tab'){if(open){if(inp.value.trim()&&list.length)pick(hi);else hide()}}
    else if(e.key==='Enter'){
      if(inp.value.trim()===''&&!nav){if(allowEmpty&&cur){cur='';inp.dataset.v='';onSelect&&onSelect('',null)}hide();if(onEmptyEnter){e.preventDefault();e.stopPropagation();onEmptyEnter();return}return}
      if(open&&list.length&&(inp.value.trim()!==''||nav)){e.preventDefault();e.stopPropagation();const ad=list[hi]&&list[hi].add;pick(hi);if(!ad)focusNext(inp)}
      else if(open){e.preventDefault();e.stopPropagation()}
    }
  });
  /* typed text that matches nothing: pick the exact match, or create it as new (onAdd) */
  function commit(){const q=inp.value.trim();if(!q||q===lab(cur))return;const ql=q.toLowerCase();const all=items();const ex=all.find(x=>String(x.l).toLowerCase()===ql||String(x.l).toLowerCase().split(' — ')[0]===ql);
    if(ex){cur=ex.v;inp.value=ex.l;inp.dataset.v=cur;onSelect&&onSelect(cur,ex);return}
    if(onAdd)onAdd(q,v=>{if(!v)return;cur=v;inp.value=lab(v);inp.dataset.v=v;onSelect&&onSelect(v,items().find(x=>x.v===v))})}
  inp.addEventListener('change',commit);
  inp.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement===inp)return;hide();if(inp.value.trim()===''&&allowEmpty){if(cur){cur='';inp.dataset.v='';onSelect&&onSelect('',null)}}else inp.value=lab(cur)},150));
  const api={el:inp,commit,get:()=>cur,set:v=>{cur=v||'';inp.value=lab(cur);inp.dataset.v=cur},hide,refresh:()=>{inp.value=lab(cur)}};
  inp._combo=api;return api;
}

/* ===== ENTER KEY NAVIGATION ===== */
function visible(e){return !!(e.offsetWidth||e.offsetHeight||e.getClientRects().length)}
function focusables(scope){if(!scope)return[];return $$('input:not([type=hidden]):not([disabled]):not([readonly]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=color]),select:not([disabled]),textarea:not([readonly])',scope).filter(e=>visible(e)&&!e.closest('.no-enter'))}
function focusNext(el){const scope=el.closest('.modal')||el.closest('.page')||document.body;const L=focusables(scope);const i=L.indexOf(el);if(i>=0&&i<L.length-1){const n=L[i+1];n.focus();if(n.select&&n.type!=='date'&&n.type!=='month')try{n.select()}catch(e){}}else{const b=scope.querySelector('[data-submit]');b&&b.focus()}}
document.addEventListener('keydown',e=>{
  const el=e.target;
  if(e.key==='Enter'&&!e.defaultPrevented){
    if(!el.matches||!el.matches('input,select,textarea'))return;
    if(el.matches('textarea')&&!e.ctrlKey)return;
    if(el.closest('.no-enter')||el.type==='checkbox'||el.type==='file')return;
    e.preventDefault();focusNext(el);
  }
  const k=(e.key||'').toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='k'){e.preventDefault();const g=$('#gsearch');g&&g.focus()}
  if((e.ctrlKey||e.metaKey)&&k==='s'){const ov=$$('.ov').pop();const b=ov?ov.querySelector('[data-submit]'):$('.page [data-submit]');if(b){e.preventDefault();b.click()}}
  if(e.altKey&&ME&&!e.ctrlKey){const map={n:'voucher/sale',p:'voucher/purchase',r:'payments',e:'expenses',d:'dashboard'};if(map[k]){e.preventDefault();go(map[k])}}
});

/* ===== FORMS ===== */
function buildForm(fields,data,cls=''){
  const grid=h('div',{class:'fgrid '+cls});const ctl={};
  fields.forEach(f=>{
    if(f.type==='section'){grid.append(h('div',{class:'fld span2',style:{marginTop:'6px',color:'var(--pri)',fontWeight:'600',borderBottom:'1px solid var(--bd)',paddingBottom:'3px'}},t(f.l),/opening/i.test(f.l)&&!isAdmin()?h('small',{class:'mut',style:{fontWeight:400,marginLeft:'8px'}},'🔒 '+t('Only admin can change opening balances')):null));return}
    let el,get;const v=data[f.k]??f.def??'';
    if(f.type==='combo'){const c=combo({items:f.items,value:v,allowEmpty:!f.req,onSelect:f.onSelect,onAdd:f.onAdd,addLabel:f.addLabel});el=c.el;get=()=>c.get();ctl[f.k]={el,get,c}}
    else if(f.type==='select'){el=select(typeof f.opts==='function'?f.opts():f.opts,v);if(f.onChange)el.addEventListener('change',()=>f.onChange(el.value));get=()=>el.value}
    else if(f.type==='check'){el=h('input',{type:'checkbox'});el.checked=!!v;get=()=>el.checked}
    else if(f.type==='textarea'){el=h('textarea',{class:'inp',rows:f.rows||2});el.value=v;get=()=>el.value.trim()}
    else if(f.type==='number'){el=numInp(v);get=()=>num(el.value)}
    else if(f.type==='color'){el=h('input',{type:'color',class:'inp',value:v||'#0f766e',style:{height:'36px',padding:'2px'}});get=()=>el.value}
    else{el=h('input',{class:'inp',type:f.type||'text',value:v,placeholder:f.ph||'',autocomplete:'off'});get=()=>el.value.trim()}
    if(/^opening/.test(f.k||'')&&!isAdmin()){const orig=data[f.k];el.disabled=true;el.title=t('Only admin can change opening balances');get=()=>orig===undefined?(f.type==='number'?0:''):orig;if(ctl[f.k])ctl[f.k].get=get}
    if(!ctl[f.k])ctl[f.k]={el,get};
    grid.append(h('label',{class:'fld'+(f.span?' span2':'')+(f.type==='check'?' chk':'')},f.type==='check'?el:null,h('span',null,t(f.l)+(f.req?' *':'')),f.type==='check'?null:el,f.help?h('small',null,t(f.help)):null));
  });
  return{el:grid,ctl,get(){const o={};for(const f of fields){if(f.type==='section')continue;const v=ctl[f.k].get();if(f.req&&(v===''||v==null)){toast(t(f.l)+' — '+t('is required'),'err');ctl[f.k].el.focus();return null}o[f.k]=v}return o}};
}
function editModal(cfg,rec,onDone){
  const isNew=!rec;const data=rec?{...rec}:{...(typeof cfg.defaults==='function'?cfg.defaults():cfg.defaults||{})};
  const fields=typeof cfg.fields==='function'?cfg.fields(data):cfg.fields;
  const F=buildForm(fields,data,cfg.cls||'');
  const doSave=()=>{const o=F.get();if(!o)return;const out={...data,...o,id:data.id||uid()};if(cfg.validate){const msg=cfg.validate(out,isNew);if(msg){toast(msg,'err');return}}if(cfg.beforeSave)cfg.beforeSave(out,isNew);upsert(cfg.coll,out);logAct((isNew?'Added ':'Updated ')+cfg.title+': '+(out.name||out.no||out.username||''));m.close();toast(t('Saved successfully'));onDone&&onDone(out)};
  const m=modal((isNew?t('Add'):t('Edit'))+' — '+t(cfg.title),h('div',null,F.el,cfg.note?h('p',{class:'hint'},t(cfg.note)):null),[btn(t('Cancel'),()=>m.close(),'ghost'),btn(t('Save'),doSave,'pri',{'data-submit':1})],{wide:cfg.wide});
  return m;
}

/* ===== TABLES ===== */
function fmtT(c,v){if(c.t==='money')return fmt(v);if(c.t==='qty')return fq(v);if(c.t==='date')return fd(v);if(c.t==='bal')return balTxt(v,true);return v??''}
const isNumCol=c=>['money','qty','num','bal'].includes(c.t);
function cellVal(c,r){return c.v?c.v(r):r[c.k]}
function tbl(cols,rows,{empty,click,foot=true,max}={}){
  const th=h('thead',null,h('tr',null,cols.map(c=>h('th',{class:isNumCol(c)?'r':''},t(c.l)))));
  const tb=h('tbody');
  if(!rows.length)tb.append(h('tr',null,h('td',{colspan:cols.length,class:'empty'},empty||t('No records found'))));
  const R=max?rows.slice(0,max):rows;
  for(const r of R){tb.append(h('tr',click?{class:'clk',onclick:e=>{if(!e.target.closest('button'))click(r)}}:null,cols.map(c=>{const v=c.f?c.f(r):fmtT(c,cellVal(c,r));const cv=c.f?null:cellVal(c,r);const cl=(isNumCol(c)?'r ':'')+(c.cls?(typeof c.cls==='function'?c.cls(r):c.cls):autoCls(c,cv));return h('td',{class:cl},typeof v==='string'&&!c.f?drcr(v):v)})))}
  let tf=null;
  if(foot&&rows.length&&cols.some(c=>c.tot))tf=h('tfoot',null,h('tr',null,cols.map((c,i)=>h('td',{class:(isNumCol(c)?'r ':'')+(c.tot?autoCls(c,sum(rows,r=>cellVal(c,r))):'')},c.tot?drcr(fmtT(c,sum(rows,r=>cellVal(c,r)))):(i===0?t('Total')+' ('+dg(rows.length)+')':'')))));
  return h('div',{class:'tw'},h('table',{class:'tb'},th,tb,tf));
}
function matchQ(q,s){const toks=String(q||'').toLowerCase().split(/\s+/).filter(Boolean);s=String(s||'').toLowerCase();return toks.every(x=>s.includes(x))}
function searchList(container,{rows,cols,text,top,click,ph,noExport}){
  const q=h('input',{class:'inp search',placeholder:ph||t('Type to search...')});
  const box=h('div');let cur=[];
  const draw=()=>{cur=rows().filter(r=>matchQ(q.value,text(r)));box.innerHTML='';box.append(tbl(cols,cur,{click}))};
  q.addEventListener('input',draw);draw();
  const ttl=()=>{const pg=container.closest('.page')||container.closest('.modal');const h2=pg&&(pg.querySelector('.ph h2')||pg.querySelector('.mh b'));const tb=pg&&pg.querySelector('.tab.on');return((h2?h2.textContent:'Export')+(tb?' - '+tb.textContent:'')).replace(/^[^\w\u0980-\u09FF]+/,'')};
  const ex=noExport||typeof exportTableXlsx!=='function'?null:h('span',{class:'pa',style:{marginLeft:'auto'}},...excelButtons(ttl,()=>cols,()=>cur,()=>q.value?t('Search')+': '+q.value:''));
  container.append(h('div',{class:'toolbar no-enter'},q,top||null,ex),box);
  return{draw,q};
}
function crudList(container,cfg){
  let L=null;const LR={draw:()=>L&&L.draw()};
  const actions=r=>h('div',{class:'acts'},...(cfg.extra?cfg.extra(r,LR):[]),r.editCount?btn('🕘',()=>showRecHistory(cfg.coll,r.id),'sm ghost',{title:t('Edit History')}):null,can(cfg.mod,3)&&!(cfg.locked&&cfg.locked(r))?btn('✏️ '+t('Edit'),()=>editModal(cfg,r,()=>L.draw()),'sm act a-edit',{title:t('Edit')}):null,can(cfg.mod,3)&&!(cfg.locked&&cfg.locked(r))?btn('🗑 '+t('Delete'),async()=>{const msg=cfg.inUse&&cfg.inUse(r);if(msg){toast(msg,'err');return}if(await deleteBox(t('Delete this record?')+' '+(r.name||recLabel(cfg.coll,r)||'')))
    {removeRec(cfg.coll,r.id);toast(t('Deleted — a copy is kept in Settings → Deleted Data'));L.draw();cfg.after&&cfg.after()}},'sm act a-del',{title:t('Delete')}):null);
  const top=h('div',{class:'pa'},cfg.top||null,can(cfg.mod,2)?btn('+ '+t('Add New'),()=>editModal(cfg,null,()=>{L.draw();cfg.after&&cfg.after()}),'pri'):null);
  L=searchList(container,{rows:()=>DB[cfg.coll].filter(cfg.filter||(()=>true)),cols:[...cfg.cols,{l:'Actions',f:actions}],text:r=>cfg.cols.map(c=>{const v=cellVal(c,r);return v}).join(' ')+' '+(r.nameBn||''),top,click:cfg.click});
  return L;
}
function pageHead(title,...actions){return h('div',{class:'ph'},h('h2',null,title),h('div',{class:'pa'},actions))}
function tabs(defs,onPick,initial){const bar=h('div',{class:'tabs'});const bs=defs.map(([k,l])=>{const b=h('button',{class:'tab',type:'button',onclick:()=>pick(k)},t(l));b.dataset.k=k;return b});bar.append(...bs);function pick(k){bs.forEach(b=>b.classList.toggle('on',b.dataset.k===k));onPick(k)}setTimeout(()=>pick(initial||defs[0][0]),0);return bar}

/* ===== DATE RANGE ===== */
const PRESETS=[['today','Today'],['yesterday','Yesterday'],['thisWeek','This Week'],['last7','Last 7 Days'],['thisMonth','This Month'],['lastMonth','Last Month'],['last30','Last 30 Days'],['last90','Last 3 Months'],['thisYear','This Year'],['lastYear','Last Year'],['fy','This Fiscal Year (Jul-Jun)'],['lastFy','Last Fiscal Year'],['all','All Time'],['custom','Custom Range']];
function presetRange(k){const d=new Date(),y=d.getFullYear(),m=d.getMonth();const D=(a,b,c)=>iso(new Date(a,b,c));
  switch(k){case'today':return[today(),today()];case'yesterday':{const x=D(y,m,d.getDate()-1);return[x,x]}
  case'thisWeek':{const off=(d.getDay()+1)%7;return[D(y,m,d.getDate()-off),today()]}
  case'last7':return[D(y,m,d.getDate()-6),today()];case'last30':return[D(y,m,d.getDate()-29),today()];case'last90':return[D(y,m-3,d.getDate()+1),today()];
  case'thisMonth':return[D(y,m,1),D(y,m+1,0)];case'lastMonth':return[D(y,m-1,1),D(y,m,0)];
  case'thisYear':return[D(y,0,1),D(y,11,31)];case'lastYear':return[D(y-1,0,1),D(y-1,11,31)];
  case'fy':{const fy=m>=6?y:y-1;return[D(fy,6,1),D(fy+1,5,30)]}case'lastFy':{const fy=(m>=6?y:y-1)-1;return[D(fy,6,1),D(fy+1,5,30)]}
  case'all':return['',''];default:return null}}
function dateRange(init,onChange){
  const sel=select(PRESETS.map(([k,l])=>[k,t(l)]),init||'thisMonth');
  const f=h('input',{type:'date',class:'inp'}),to=h('input',{type:'date',class:'inp'});
  const apply=cb=>{const r=presetRange(sel.value);if(r){f.value=r[0];to.value=r[1]}cb&&onChange&&onChange()};
  sel.addEventListener('change',()=>apply(true));
  f.addEventListener('change',()=>{sel.value='custom';onChange&&onChange()});to.addEventListener('change',()=>{sel.value='custom';onChange&&onChange()});
  apply(false);
  return{el:h('div',{class:'drange no-enter'},sel,f,h('span',{class:'mut'},'→'),to),get:()=>[f.value||'0000-01-01',to.value||'9999-12-31'],label:()=>(f.value?fd(f.value):t('Beginning'))+' — '+(to.value?fd(to.value):t('Till date')),set:(a,b)=>{sel.value='custom';f.value=a||'';to.value=b||''}};
}
const inR=(d,[a,b])=>(d||'')>=a&&(d||'')<=b;

/* ===== AUTH / PERMISSIONS ===== */
const MODS=[['dashboard','Dashboard'],['sales','Sales'],['purchases','Purchases'],['returns','Returns'],['payments','Collection & Payment'],['products','Products'],['inventory','Inventory'],['parties','Parties'],['expenses','Expenses'],['salary','Staff & Salary'],['loans','Loans'],['accounts','Accounts & Funds'],['side','Side Business'],['reports','Reports'],['settings','Settings'],['users','Users & Access']];
const LEVELS=[[0,'No Access'],[1,'View'],[2,'Add New'],[3,'Full (Edit & Delete)']];
/* per-user access kept in synced settings: dashboard on/off and which fund accounts the user can see */
function uAcc(u){const A=(DB.settings&&DB.settings.userAccess)||{};const k=String(u||(ME&&ME.username)||'').toLowerCase();if(A[k])return A[k];if(!u&&ME&&ME.name){const f=String(ME.name).toLowerCase().trim().split(/\s+/)[0];if(A[f])return A[f]}return null}
function fundLimit(){if(!ME||ME.role==='admin')return null;const a=uAcc();return a&&Array.isArray(a.funds)&&a.funds.length?a.funds:null}
function accVis(a){const L=fundLimit();if(!L)return true;const id=typeof a==='string'?a:a&&a.id;return L.includes(id)}
function can(mod,l=1){if(!ME)return false;if(ME.role==='admin')return true;if(mod==='dashboard'&&l<=1){const a=uAcc();if(a&&a.dash)return true}
  if(fundLimit()&&(mod==='banking'||mod==='dps'))return false;return num((ME.perms||{})[mod])>=l}
const isAdmin=()=>!!ME&&ME.role==='admin';
const ROLES=[['user','User (custom access)'],['moderator','Moderator'],['ceo','CEO (sees everything, changes nothing)'],['salesrep','Sales Rep'],['admin','Administrator (full access)']];
const roleName=r=>t(({admin:'Administrator',moderator:'Moderator',ceo:'CEO',salesrep:'Sales Rep'})[r]||'User');
const ROLE_TPL={
  moderator:{dashboard:1,sales:3,purchases:3,returns:3,payments:3,products:3,inventory:3,parties:3,expenses:3,salary:2,loans:2,accounts:2,side:2,reports:1,settings:1,users:0},
  ceo:{dashboard:1,sales:1,purchases:1,returns:1,payments:1,products:1,inventory:1,parties:1,expenses:1,salary:1,loans:1,accounts:1,side:1,reports:1,settings:1,users:1},
  salesrep:{dashboard:1,sales:2,purchases:0,returns:2,payments:2,products:1,inventory:1,parties:2,expenses:0,salary:0,loans:0,accounts:0,side:0,reports:1,settings:0,users:0}};
function fundOk(v){if(!fundLimit())return true;v.append(h('div',{class:'page'},h('div',{class:'card empty'},'🔒 '+t('You do not have access to this section.'))));return false}
function adminOnly(v){if(isAdmin())return true;v.append(h('div',{class:'page'},h('div',{class:'card empty'},'🔒 '+t('Only admin can change opening balances'))));return false}
function guard(v,mod,l=1){if(can(mod,l))return true;v.append(h('div',{class:'page'},h('div',{class:'card empty'},'🔒 '+t('You do not have access to this section.'))));return false}
