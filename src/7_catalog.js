/* ===== STANDARD PRODUCT CATALOG (Bangladesh construction materials) ===== */
const CATALOG={
  cats:[['c_rod','Rod (MS Rod)','রড','Grade, Length (ft), Pcs per Ton'],['c_cem','Cement','সিমেন্ট','Type (OPC/PCC), Bag Weight (kg)'],['c_ang','MS Angle','এমএস অ্যাঙ্গেল','Grade'],['c_flat','MS Flat Bar','এমএস ফ্ল্যাট বার','Grade'],['c_sq','MS Square Bar','এমএস স্কয়ার বার','Grade'],['c_round','MS Plain Round Bar','এমএস প্লেইন রাউন্ড বার','Grade'],['c_chn','MS Channel / Beam','এমএস চ্যানেল / বিম','Grade'],['c_wire','Binding Wire','বাইন্ডিং তার','Gauge'],['c_sheet','MS Sheet / Plate','এমএস শিট / প্লেট','Thickness, Sheet Size'],['c_ci','CI / Color Sheet (Dheu Tin)','ঢেউ টিন / কালার শিট','Thickness, Length'],['c_snd','Sand','বালু','Type (Local/Sylhet), FM'],['c_stn','Stone / Khoa','পাথর / খোয়া','Source'],['c_brk','Brick','ইট','Class']],
  rodSizes:['8mm','10mm','12mm','16mm','20mm','22mm','25mm','28mm','32mm','40mm'],
  rods:[['BSRM',['Xtreme B500CWR','Xtreme B500DWR','Maxima Grade 80','Centura Epoxy Coated']],['AKS',['G400','TMT 500W','TMT 550W']],['KSRM',['B420DWR','B500CWR','Premium B500DWR 80G']],['GPH Ispat',['B500CWR','Quantum B500DWR']],
    ['SSRM (Seema Steel)',['400W','500W']],['RSRM (Ratanpur Steel)',['400W','500W']],['Rahim Steel',['500W']],['Anwar Ispat',['500W']],['Bashundhara Multi Steel',['500W']],['Baizid Steel',['500W']],['Meghna Steel',['500W']],['KDS Steel',['500W']]],
  shapes:[['c_ang','MS Angle',['25x25x3mm','25x25x5mm','32x32x3mm','38x38x5mm','40x40x5mm','40x40x6mm','50x50x5mm','50x50x6mm','65x65x6mm','75x75x6mm','75x75x8mm']],
    ['c_flat','MS Flat Bar',['20x3mm','25x3mm','25x5mm','32x5mm','38x5mm','40x6mm','50x6mm','50x8mm','65x8mm','75x10mm']],
    ['c_sq','MS Square Bar',['10mm','12mm','16mm','20mm','25mm']],['c_round','MS Plain Round Bar',['6mm','8mm','10mm','12mm']],
    ['c_chn','MS Channel',['75x40mm','100x50mm','125x65mm','150x75mm']]],
  cements:['Shah','Asha','Fresh','Bashundhara','King Brand','Bir','Confidence','Seven Rings','Premier','Crown','Akij','Holcim','Supercrete','Scan','Ruby','Aman','Royal','Camel Brand','Anwar','Tiger','Diamond','Mir'],
  sheets:[
    ['c_sheet','MS Sheet (Plain)','un1',['0.8mm','1mm','1.2mm','1.5mm','2mm','2.5mm','3mm','4mm','5mm','6mm','8mm','10mm','12mm','16mm','20mm','25mm'],['4x8 ft']],
    ['c_sheet','MS Chequered Plate','un1',['3mm','4mm','5mm','6mm','8mm'],['4x8 ft']],
    ['c_sheet','GP Sheet (Galvanized Plain)','un3',['0.25mm','0.32mm','0.36mm','0.42mm','0.46mm','0.50mm'],['4x8 ft']],
    ['c_sheet','HR Coil Sheet','un1',['1.6mm','2mm','2.5mm','3mm','4mm','5mm','6mm'],['4x8 ft']],
    ['c_sheet','CR Sheet (Cold Rolled)','un3',['0.5mm','0.6mm','0.8mm','1mm','1.2mm','1.5mm'],['4x8 ft']],
    ['c_ci','CI Sheet (Dheu Tin)','un3',['0.20mm','0.25mm','0.32mm','0.36mm','0.42mm'],['6 ft','7 ft','8 ft','9 ft','10 ft','12 ft']],
    ['c_ci','Color Coated CI Sheet','un3',['0.32mm','0.36mm','0.42mm','0.46mm'],['6 ft','8 ft','10 ft','12 ft']],
    ['c_ci','Plain Tin (Flat)','un3',['0.25mm','0.32mm','0.42mm'],['8 ft']],
    ['c_ci','Ridge Tin','un3',['0.32mm','0.42mm'],['8 ft']]],
  others:[['c_wire','Binding Wire (GI)','20 Gauge','un1'],['c_wire','Binding Wire (Black)','20 Gauge','un1'],['c_snd','Sylhet Sand','','un4'],['c_snd','Local Sand','','un4'],['c_snd','Filling (Bhiti) Sand','','un4'],['c_stn','Stone Chips 3/4 inch','','un4'],['c_stn','Stone Chips 1/2 inch','','un4'],['c_stn','Brick Chips (Khoa) 3/4 inch','','un4'],['c_stn','Shingles','','un4'],['c_brk','Brick 1st Class','','un3'],['c_brk','Brick 2nd Class','','un3'],['c_brk','Brick Picket','','un3'],['c_brk','Auto Brick','','un3']]};
function loadCatalog(){
  let nP=0;const lc=s=>String(s||'').toLowerCase().trim();
  for(const [id,n,b,f] of CATALOG.cats)if(!byId('categories',id)&&!DB.categories.some(c=>lc(c.name)===lc(n)))DB.categories.push({id,name:n,nameBn:b,fields:f});
  const cat=id=>byId('categories',id)?id:(DB.categories.find(c=>lc(c.name)===lc(CATALOG.cats.find(x=>x[0]===id)[1]))||{}).id;
  const brand=n=>{let b=DB.brands.find(x=>lc(x.name)===lc(n));if(!b){b={id:uid(),name:n,nameBn:''};DB.brands.push(b)}return b.id};
  const size=(n,c)=>{let s=DB.sizes.find(x=>lc(x.name)===lc(n)&&x.catId===c);if(!s){s={id:uid(),name:n,nameBn:'',catId:c};DB.sizes.push(s)}return s.id};
  const unit=(n,b)=>{let u=DB.units.find(x=>lc(x.name)===lc(n));if(!u){u={id:uid(),name:n,nameBn:b};DB.units.push(u)}return u.id};
  const ton=unit('Ton','টন'),kg=unit('Kg','কেজি'),bag=unit('Bag','ব্যাগ');
  const names=new Set(DB.products.map(p=>lc(p.name)));let code=DB.products.length;
  const add=(name,catId,brandId,sizeId,u,attrs)=>{if(names.has(lc(name)))return;names.add(lc(name));code++;DB.products.push({id:uid(),code:'P'+String(code).padStart(4,'0'),name,nameBn:'',catId,brandId,sizeId,unit:u,attrs:attrs||{},purchasePrice:0,salePrice:0,reorder:0,openingQty:0,openingRate:0,openingDate:'',active:true});nP++};
  const cRod=cat('c_rod');
  for(const [bn,vars] of CATALOG.rods){const b=brand(bn);for(const v of vars)for(const s of CATALOG.rodSizes)add(bn.replace(/\s*\(.*\)/,'')+' '+v+' '+s,cRod,b,size(s,cRod),kg,{Grade:v})}
  const loc=brand('Local');
  for(const [cid,lbl,list] of CATALOG.shapes){const c=cat(cid);for(const s of list)add(lbl+' '+s,c,loc,size(s,c),kg,{})}
  const cC=cat('c_cem'),s50=size('50 kg Bag',cC);
  for(const bn of CATALOG.cements){const b=brand(bn==='Shah'||bn==='Asha'||bn==='Fresh'||bn==='Premier'||bn==='Crown'||bn==='Akij'||bn==='Confidence'||bn==='Bashundhara'||bn==='Scan'||bn==='Ruby'||bn==='Aman'||bn==='Royal'||bn==='Anwar'||bn==='Tiger'||bn==='Diamond'||bn==='Mir'?bn+' Cement':bn==='King Brand'||bn==='Bir'?bn+' Cement':bn==='Seven Rings'?'Seven Rings Cement':bn);
    for(const ty of ['PCC','OPC'])add(bn+' Cement '+ty+' 50 kg Bag',cC,b,s50,bag,{'Type (OPC/PCC)':ty,'Bag Weight (kg)':'50'})}
  for(const [cid,lbl,u,ths,lens] of CATALOG.sheets){const c=cat(cid);for(const th of ths)for(const ln of lens){const sz=th+' × '+ln;add(lbl+' '+sz,c,loc,size(sz,c),byId('units',u)?u:kg,{Thickness:th,[cid==='c_ci'?'Length':'Sheet Size']:ln})}}
  for(const [cid,n,attr,u] of CATALOG.others){const c=cat(cid);add(n,c,loc,'',byId('units',u)?u:kg,attr?{Gauge:attr}:{})}
  if(nP&&typeof bnNamesMigrate==='function')bnNamesMigrate(true);
  return nP;
}
/* the standard product list is no longer added automatically (the shop's own list is used) */
function catalogMigrate(){DB.settings.catalogV1=DB.settings.catalogV2=true;return;if(DB.settings.catalogV1&&!DB.settings.catalogV2){const n=loadCatalog();DB.settings.catalogV2=true;save();if(n)setTimeout(()=>ME&&toast(t('Standard product list added')+': '+dg(n)+' '+t('products')),1200);return}if(DB.settings.catalogV1)return;DB.settings.catalogV2=true;
  const old=['BSRM Rod 500W 8mm','BSRM Rod 500W 10mm','BSRM Rod 500W 12mm','BSRM Rod 500W 16mm','AKS Rod 500W 12mm','Shah Cement PCC 50 kg Bag','Shah Cement Cement PCC 50 kg Bag','Premier Cement PCC 50 kg Bag','Premier Cement Cement PCC 50 kg Bag','Bashundhara Cement OPC 50 kg Bag','Bashundhara Cement Cement OPC 50 kg Bag','Sand Sylhet','Brick 1st Class Standard'];
  const used=new Set();DB.vouchers.forEach(v=>v.items.forEach(i=>used.add(i.pid)));DB.adjustments.forEach(a=>used.add(a.pid));
  DB.products=DB.products.filter(p=>!(old.includes(p.name)&&!used.has(p.id)&&!num(p.openingQty)&&!num(p.salePrice)&&!num(p.purchasePrice)));
  const n=loadCatalog();DB.settings.catalogV1=true;save();if(n)setTimeout(()=>ME&&toast(t('Standard product list added')+': '+dg(n)+' '+t('products')),1200)}

/* ===== DEFAULT STAFF USERS (user1 … user10) ===== */
function usersMigrate(){if(DB.settings.usersV1)return;
  const perms={dashboard:1,sales:2,purchases:2,returns:2,payments:2,products:2,inventory:2,parties:2,expenses:2,salary:0,loans:0,accounts:1,side:0,reports:1,settings:0,users:0};
  for(let i=1;i<=10;i++){const u='user'+i;if(DB.users.some(x=>x.username.toLowerCase()===u))continue;DB.users.push({id:'u_user'+i,username:u,name:'User '+i,pw:pwHash(u,'bappy1234'),role:'user',perms:{...perms},active:true,createdAt:new Date().toISOString(),createdBy:'system'})}
  DB.settings.usersV1=true;save()}

/* ===== DEFAULT LOGO ===== */
const DEFAULT_LOGO='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNDAgMjQwIiB3aWR0aD0iMjQwIiBoZWlnaHQ9IjI0MCI+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9ImciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiMxNGEzOGYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMwYTRmNDkiLz48L2xpbmVhckdyYWRpZW50PgogICAgPGxpbmVhckdyYWRpZW50IGlkPSJzIiB4MT0iMCIgeTE9IjAiIHgyPSIwIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjZmZmZmZmIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjZDdlZmU5Ii8+PC9saW5lYXJHcmFkaWVudD4KICAgIDxwYXRoIGlkPSJhcmNUb3AiIGQ9Ik0gMzggMTIwIEEgODIgODIgMCAwIDEgMjAyIDEyMCIvPgogICAgPHBhdGggaWQ9ImFyY0JvdCIgZD0iTSAzMCAxMjAgQSA5MCA5MCAwIDAgMCAyMTAgMTIwIi8+CiAgPC9kZWZzPgogIDxjaXJjbGUgY3g9IjEyMCIgY3k9IjEyMCIgcj0iMTE2IiBmaWxsPSJ1cmwoI2cpIi8+CiAgPGNpcmNsZSBjeD0iMTIwIiBjeT0iMTIwIiByPSIxMDQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLW9wYWNpdHk9Ii41NSIgc3Ryb2tlLXdpZHRoPSIyIi8+CiAgPGNpcmNsZSBjeD0iMTIwIiBjeT0iMTIwIiByPSI3MCIgZmlsbD0iI2ZmZmZmZiIgZmlsbC1vcGFjaXR5PSIuMDgiIHN0cm9rZT0iI2Y1Yjk0MiIgc3Ryb2tlLXdpZHRoPSIyLjUiLz4KICA8IS0tIHJlYmFycyBza3lsaW5lIC0tPgogIDxnIGZpbGw9InVybCgjcykiPgogICAgPHJlY3QgeD0iODQiIHk9Ijk2IiB3aWR0aD0iMTIiIGhlaWdodD0iNzAiIHJ4PSIyIi8+CiAgICA8cmVjdCB4PSIxMDMiIHk9Ijc2IiB3aWR0aD0iMTIiIGhlaWdodD0iOTAiIHJ4PSIyIi8+CiAgICA8cmVjdCB4PSIxMjUiIHk9IjY2IiB3aWR0aD0iMTIiIGhlaWdodD0iMTAwIiByeD0iMiIvPgogICAgPHJlY3QgeD0iMTQ0IiB5PSI4OCIgd2lkdGg9IjEyIiBoZWlnaHQ9Ijc4IiByeD0iMiIvPgogIDwvZz4KICA8ZyBzdHJva2U9IiMwZDZiNjIiIHN0cm9rZS13aWR0aD0iMi4yIiBzdHJva2UtbGluZWNhcD0icm91bmQiIG9wYWNpdHk9Ii44Ij4KICAgIDxwYXRoIGQ9Ik04NCAxMDRsMTItNU04NCAxMTZsMTItNU04NCAxMjhsMTItNU04NCAxNDBsMTItNU04NCAxNTJsMTItNU04NCAxNjRsMTItNSIvPgogICAgPHBhdGggZD0iTTEwMyA4NGwxMi01TTEwMyA5NmwxMi01TTEwMyAxMDhsMTItNU0xMDMgMTIwbDEyLTVNMTAzIDEzMmwxMi01TTEwMyAxNDRsMTItNU0xMDMgMTU2bDEyLTUiLz4KICAgIDxwYXRoIGQ9Ik0xMjUgNzRsMTItNU0xMjUgODZsMTItNU0xMjUgOThsMTItNU0xMjUgMTEwbDEyLTVNMTI1IDEyMmwxMi01TTEyNSAxMzRsMTItNU0xMjUgMTQ2bDEyLTVNMTI1IDE1OGwxMi01Ii8+CiAgICA8cGF0aCBkPSJNMTQ0IDk2bDEyLTVNMTQ0IDEwOGwxMi01TTE0NCAxMjBsMTItNU0xNDQgMTMybDEyLTVNMTQ0IDE0NGwxMi01TTE0NCAxNTZsMTItNSIvPgogIDwvZz4KICA8cmVjdCB4PSI3NCIgeT0iMTY2IiB3aWR0aD0iOTIiIGhlaWdodD0iNyIgcng9IjIiIGZpbGw9IiNmNWI5NDIiLz4KICAgIDx0ZXh0IGZvbnQtZmFtaWx5PSJBcmlhbCwgSGVsdmV0aWNhLCBzYW5zLXNlcmlmIiBmb250LXdlaWdodD0iNzAwIiBmb250LXNpemU9IjE5IiBmaWxsPSIjZmZmZmZmIiBsZXR0ZXItc3BhY2luZz0iMyI+PHRleHRQYXRoIGhyZWY9IiNhcmNUb3AiIHN0YXJ0T2Zmc2V0PSI1MCUiIHRleHQtYW5jaG9yPSJtaWRkbGUiPk1BLUZBVEVNQTwvdGV4dFBhdGg+PC90ZXh0PgogIDx0ZXh0IGZvbnQtZmFtaWx5PSJBcmlhbCwgSGVsdmV0aWNhLCBzYW5zLXNlcmlmIiBmb250LXdlaWdodD0iNzAwIiBmb250LXNpemU9IjE0IiBmaWxsPSIjZjVkNDhhIiBsZXR0ZXItc3BhY2luZz0iNCI+PHRleHRQYXRoIGhyZWY9IiNhcmNCb3QiIHN0YXJ0T2Zmc2V0PSI1MCUiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkVOVEVSUFJJU0U8L3RleHRQYXRoPjwvdGV4dD4KICA8Y2lyY2xlIGN4PSIzNCIgY3k9IjEyMCIgcj0iMyIgZmlsbD0iI2Y1Yjk0MiIvPjxjaXJjbGUgY3g9IjIwNiIgY3k9IjEyMCIgcj0iMyIgZmlsbD0iI2Y1Yjk0MiIvPgo8L3N2Zz4K';
function logoMigrate(){const I=DB.settings.invoice;if(!DB.settings.logoV1){if(!I.logo)I.logo=DEFAULT_LOGO;DB.settings.logoV1=true;save()}}

/* ===== EXTRA ADMIN USER: bappy / bappy ===== */
function bappyUserMigrate(){if(DB.settings.bappyUserV1)return;if(!DB.users.some(u=>u.username.toLowerCase()==='bappy'))DB.users.push({id:'u_bappy',username:'bappy',name:'Bappy',pw:pwHash('bappy','bappy'),role:'admin',perms:{},active:true,createdAt:new Date().toISOString(),createdBy:'system'});DB.settings.bappyUserV1=true;save()}

/* most selling is by Kg, not Ton: move unused Ton products (rods) to Kg, converting prices and quantities */
function kgMigrate(){const T=DB.units.find(u=>/^ton$/i.test(u.name)),K=DB.units.find(u=>/^kg$/i.test(u.name));if(!T||!K)return;
  const used=new Set();for(const v of DB.vouchers)for(const it of v.items||[])used.add(it.pid);for(const a of DB.adjustments)used.add(a.pid);
  let n=0;for(const p of DB.products){if(p.unit!==T.id||used.has(p.id)||(p.createdAt&&p.createdAt>'2026-12-28T15:00'))continue;p.unit=K.id;['purchasePrice','salePrice','openingRate'].forEach(k=>{if(num(p[k]))p[k]=r2(num(p[k])/1000)});['openingQty','reorder'].forEach(k=>{if(num(p[k]))p[k]=r2(num(p[k])*1000)});n++}
  if(n){save();if(typeof logAct==='function'&&ME)logAct('Changed '+n+' products from Ton to Kg')}if(n)setTimeout(()=>ME&&toast(t('Products changed from Ton to Kg')+': '+n),1800)}

/* selling without stock is allowed (with an alert) */
function negStockMigrate(){if(DB.settings.negStockV1)return;DB.settings.allowNegative=true;DB.settings.alertNegative=true;if(DB.settings.alertLow===undefined)DB.settings.alertLow=true;DB.settings.negStockV1=true;save()}

/* ===== ONE-TIME CLEAN-UP ON EACH DEVICE: the old automatic standard product list =====
   Every device used to build that list itself, each with its own record ids, so deleting it on one
   computer could not remove another device's copy. This removes, on this device, the old standard items
   that were never used anywhere. Items used in a bill, adjustment or with opening stock / prices are kept
   (only hidden from the pick lists), so no information is lost. Removed items stay recoverable on the server. */
function stdCatalogNames(){const keep=DB;let names=new Set();
  try{DB={...keep,settings:{...keep.settings},products:[],categories:JSON.parse(JSON.stringify(keep.categories||[])),brands:[],sizes:[],units:JSON.parse(JSON.stringify(keep.units||[]))};loadCatalog();names=new Set(DB.products.map(p=>String(p.name).toLowerCase().trim()))}catch(e){}finally{DB=keep}return names}
function oldCatalogCleanup(force){const KEYC='mfe_oldcat_v1';try{if(!force&&localStorage.getItem(KEYC))return null}catch(e){}
  const std=stdCatalogNames();if(!std.size)return null;
  const used=new Set();(DB.vouchers||[]).forEach(v=>(v.items||[]).forEach(i=>used.add(i.pid)));(DB.adjustments||[]).forEach(a=>{used.add(a.pid);(a.items||[]).forEach(i=>used.add(i.pid))});
  (DB.transfers||[]).forEach(x=>(x.items||[]).forEach(i=>used.add(i.pid)));
  const old=DB.products.filter(p=>!String(p.id).startsWith('pr_')&&std.has(String(p.name).toLowerCase().trim()));
  const keepIt=p=>used.has(p.id)||num(p.openingQty)||num(p.salePrice)||num(p.purchasePrice);
  const rm=old.filter(p=>!keepIt(p)),hide=old.filter(p=>keepIt(p)&&p.active!==false);
  const ids=new Set(rm.map(p=>p.id));for(const p of rm){try{pushTrash('products',p,recLabel('products',p))}catch(e){}}if(ids.size)DB.products=DB.products.filter(p=>!ids.has(p.id));
  for(const p of hide)upsert('products',{...p,active:false});
  if(rm.length||hide.length){logAct('Old standard product list cleaned: '+rm.length+' removed, '+hide.length+' used ones hidden');save()}
  try{localStorage.setItem(KEYC,new Date().toISOString())}catch(e){}
  if(rm.length||hide.length)setTimeout(()=>{try{renderApp();toast(t('Old product list removed from this device')+': '+dg(rm.length)+(hide.length?' • '+t('kept (used in bills), hidden')+': '+dg(hide.length):''))}catch(e){}},400);
  return{removed:rm.length,hidden:hide.length,keptNames:hide.map(p=>p.name)}}
