import asyncio, json, re, time, uuid, hashlib, os
from urllib.parse import urlparse
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath(os.environ.get('APP',os.path.join(os.path.dirname(__file__),'..','MA-FATEMA-DMS.html')))
HOST='wbjjlrghbvzffcpzjmxm.supabase.co'
PASS=[];FAIL=[]
def check(n,g,e):(PASS if g==e else FAIL).append(f"{'OK ' if g==e else 'XX '}{n}: got {g} expected {e}")
# ---------- fake of the real SQL functions (same rules) ----------
PERM_USER={"dashboard":1,"sales":2,"purchases":2,"returns":2,"payments":2,"products":2,"inventory":2,"parties":2,"expenses":2,"salary":0,"loans":0,"accounts":1,"side":0,"reports":1,"settings":0,"users":0}
H=lambda s: hashlib.sha256(s.encode()).hexdigest()
S={'users':{'fazlerabbibappy':dict(name='Fazle Rabbi Bappy',role='admin',on=True,perm={},pw=H('bappy1234'),must=True,fails=0)},'sess':{},'docs':{},'seq':0,'backups':[]}
for i in range(1,11): S['users'][f'user{i}']=dict(name=f'User {i}',role='user',on=True,perm=dict(PERM_USER),pw=H('bappy1234'),must=True,fails=0)
def juser(i):u=S['users'][i];return {'id':i,'username':i,'name':u['name'],'role':u['role'],'active':u['on'],'perms':u['perm'],'mustChange':u['must']}
def can(i,mod,l):u=S['users'][i];return u['role']=='admin' or int(u['perm'].get(mod,0))>=l
MOD={'vouchers':None,'payments':'payments','expenses':'expenses','products':'products','adjustments':'inventory','parties':'parties','loans':'loans','loanPays':'loans','transfers':'accounts','accounts':'accounts','staff':'salary','salary':'salary','sideBiz':'side','sideItems':'side','sideTxns':'side','commAdj':'purchases'}
def can_del(i,c):
    if c=='trash':return True
    if c=='vouchers':return can(i,'sales',3) or can(i,'purchases',3) or can(i,'returns',3)
    return can(i,MOD.get(c,'settings'),3)
class E(Exception):pass
def sess(tok):
    i=S['sess'].get(tok)
    if not i or not S['users'].get(i,{}).get('on'):raise E('not_signed_in')
    return i
def nseq():S['seq']+=1;return S['seq']
def rpc(fn,a):
    if fn=='app_login':
        i=(a['p_uid'] or '').strip().lower();u=S['users'].get(i)
        if not u:return {'ok':False,'error':'wrong_password'}
        if not u['on']:return {'ok':False,'error':'off'}
        if u['pw']!=H(a['p_pw'] or ''):u['fails']+=1;return {'ok':False,'error':'locked' if u['fails']>=8 else 'wrong_password'}
        u['fails']=0;tok=uuid.uuid4().hex;S['sess'][tok]=i;return {'ok':True,'token':tok,'user':juser(i)}
    if fn=='app_logout':S['sess'].pop(a['p_token'],None);return None
    me=sess(a.get('p_token'))
    if fn=='app_users_list':return [juser(i) for i in S['users']]
    if fn=='app_user_save':
        p=a['p'];i=p['username'].lower()
        if not can(me,'users',2):raise E('no_permission')
        o=(p.get('id') or '').lower()
        if o and o in S['users'] and o!=i:
            if i in S['users']:raise E('name_taken')
            S['users'][i]=S['users'].pop(o);S['sess']={k:(i if v==o else v) for k,v in S['sess'].items()}
        new=i not in S['users']
        if new and len(p.get('password',''))<4:raise E('password_short')
        u=S['users'].setdefault(i,dict(fails=0,must=False,pw=''));u.update(name=p['name'],role=p.get('role','user'),on=p.get('active',True),perm=p.get('perms') or {})
        if p.get('password'):u['pw']=H(p['password']);u['must']=False
        if not u['on']:S['sess']={k:v for k,v in S['sess'].items() if v!=i}
        return juser(i)
    if fn=='app_user_delete':
        if S['users'][me]['role']!='admin':raise E('admins_only')
        S['users'].pop(a['p_id'],None);return None
    if fn=='app_change_pw':
        if S['users'][me]['pw']!=H(a['p_old']):raise E('wrong_password')
        S['users'][me]['pw']=H(a['p_new']);S['users'][me]['must']=False;return {'ok':True}
    if fn=='doc_save':
        for r in a['p_docs']:
            if r['c']=='meta' and not can(me,'settings',2):continue
            k=(r['c'],r['i']);old=S['docs'].get(k)
            if old and not old['x'] and old['d']==r['d']:continue
            S['docs'][k]={'d':r['d'],'x':False,'s':nseq()}
        for r in a['p_dels']:
            if r['c'] in ('log','history'):continue
            if not can_del(me,r['c']):raise E('no_permission_delete')
        for r in a['p_dels']:
            k=(r['c'],r['i'])
            if r['c'] in ('log','history'):continue
            if k in S['docs'] and not S['docs'][k]['x']:S['docs'][k]={'d':{},'x':True,'s':nseq()}
        return S['seq']
    if fn=='doc_changes':
        since=a['p_since'];lim=a.get('p_limit',3000)
        rows=sorted([{'c':c,'i':i,'s':v['s'],'x':v['x'],'d':v['d']} for (c,i),v in S['docs'].items() if v['s']>since and (since>0 or not v['x'])],key=lambda r:r['s'])
        more=len(rows)>lim;rows=rows[:lim];m=rows[-1]['s'] if rows else since
        return {'rows':rows,'max':m,'more':more}
    if fn=='app_backup':S['backups'].append({'id':len(S['backups'])+1,'at':time.strftime('%Y-%m-%dT%H:%M:%SZ'),'by':me,'note':a.get('p_note'),'snap':{k:dict(v) for k,v in S['docs'].items() if not v['x']}});return len(S['backups'])
    if fn=='app_backups':return [{'id':b['id'],'at':b['at'],'by':b['by'],'docs':len(b['snap']),'note':b['note']} for b in reversed(S['backups'])]
    if fn=='app_restore':
        if S['users'][me]['role']!='admin':raise E('admins_only')
        rpc('app_backup',{'p_token':a['p_token'],'p_note':'Automatic copy before restore'})
        snap=[b for b in S['backups'] if b['id']==a['p_run']][0]['snap']
        for k,v in list(S['docs'].items()):
            if not v['x'] and k[0] not in ('log','history') and k not in snap:S['docs'][k]={'d':{},'x':True,'s':nseq()}
        for k,v in snap.items():S['docs'][k]={'d':v['d'],'x':False,'s':nseq()}
        return S['seq']
    raise E('unknown '+fn)
OFFLINE=set();CALLS={'n':0}
async def handler(route,request,dev):
    if dev in OFFLINE:return await route.abort('internetdisconnected')
    CALLS['n']+=1
    fn=urlparse(request.url).path.split('/')[-1];a=json.loads(request.post_data or '{}')
    try:res=rpc(fn,a);await route.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'access-control-allow-origin':'*'})
    except E as e:await route.fulfill(status=400,content_type='application/json',body=json.dumps({'message':str(e)}),headers={'access-control-allow-origin':'*'})

async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    errs=[]
    async def device(name,user='fazlerabbibappy',pwd='bappy1234',login=True):
        ctx=await b.new_context(viewport={'width':1366,'height':860},accept_downloads=True)
        await ctx.route(re.compile(r'https://'+re.escape(HOST)+'/.*'),lambda route,req: handler(route,req,name))
        pg=await ctx.new_page();pg.on('pageerror',lambda e:errs.append(name+' '+str(e)))
        await pg.goto(URL);await pg.wait_for_timeout(400)
        if login:await sign(pg,user,pwd)
        return pg
    async def sign(pg,user,pwd):
        await pg.fill('input[autocomplete=username]',user);await pg.fill('input[type=password]',pwd);await pg.keyboard.press('Enter');await pg.wait_for_timeout(1800)
    async def close(pg):
        for _ in range(3):
            if await pg.locator('.ov').count():await pg.keyboard.press('Escape');await pg.wait_for_timeout(80)
    srvdocs=lambda c:[i for (cc,i),v in S['docs'].items() if cc==c and not v['x']]
    # A: first device -> wrong password rejected by server
    A=await device('A',login=False)
    await sign(A,'fazlerabbibappy','nope'); check('server rejects wrong password', await A.evaluate("!!ME"), False)
    await sign(A,'fazlerabbibappy','bappy1234'); check('A logged in via server', await A.evaluate("ME&&ME.username"), 'fazlerabbibappy')
    check('default-password warning shown', await A.locator('.modal:has-text("change your password")').count(), 1); await close(A)
    await A.wait_for_timeout(2500)
    check('first device uploaded catalog (>=400 products)', len(srvdocs('products'))>=400, True)
    check('settings uploaded', ('meta','settings') in S['docs'], True)
    check('A chip synced', (await A.locator('#cloudChip').inner_text()).strip(), '☁ Synced')
    check('users from server (11)', await A.evaluate("DB.users.length"), 11)
    # A makes sale -> only changed rows sent
    n0=CALLS['n']
    await A.evaluate("""DB.parties.push({id:'c1',type:'customer',name:'Karim Traders',opening:0,createdAt:new Date().toISOString()});
      upsert('vouchers',{id:'v1',kind:'sale',no:'INV-00001',date:today(),partyId:'c1',items:[{pid:DB.products[0].id,qty:2,rate:1000,amount:2000}],subtotal:2000,discount:0,carrying:0,labour:0,total:2000,paid:0,acc:'a_cash',createdAt:new Date().toISOString(),createdBy:'fazlerabbibappy'})""")
    await A.wait_for_timeout(3000)
    check('sale on server as its own row', srvdocs('vouchers'), ['v1']); check('party row on server', 'c1' in srvdocs('parties'), True)
    # B: user1 on another computer gets server data, not its own seed
    B=await device('B','user1','bappy1234'); await close(B); await B.wait_for_timeout(1500)
    check('B (user1) sees A sale', await B.evaluate("DB.vouchers.map(v=>v.no).join()"), 'INV-00001')
    check('B products = server products (no duplicates)', await B.evaluate("DB.products.length"), len(srvdocs('products')))
    check('B user1 permissions from server', await B.evaluate("ME.perms.sales"), 2)
    await B.evaluate("go('settings')"); await B.wait_for_timeout(200); check('B user1 cannot see settings', await B.locator('#view:has-text("do not have access")').count(), 1); await B.evaluate("go('dashboard')")
    # B adds payment, A sees it
    await B.evaluate("upsert('payments',{id:'p1',type:'receive',no:'MR-00001',date:today(),partyId:'c1',amount:1500,discount:0,acc:'a_cash',createdAt:new Date().toISOString(),createdBy:'user1'})")
    await B.wait_for_timeout(3000); await A.evaluate("srvSyncNow()"); await A.wait_for_timeout(800)
    check('A got B payment', await A.evaluate("DB.payments.length"), 1); check('A balance', await A.evaluate("partyBalance('c1')"), 500)
    # user1 tries to delete (UI hides it; simulate) -> server refuses, record stays
    await B.evaluate("removeRec('payments','p1')"); await B.wait_for_timeout(3000)
    check('server refused user1 delete', 'p1' in srvdocs('payments'), True)
    await B.evaluate("srvSyncNow()"); await B.wait_for_timeout(800)
    # offline + merge: A offline adds expense, B adds adjustment
    OFFLINE.add('A'); await A.evaluate("upsert('expenses',{id:'e1',date:today(),scope:'outlet',headId:'h0',amount:5000,acc:'a_cash',createdAt:new Date().toISOString()})"); await A.wait_for_timeout(2800)
    check('A offline chip', (await A.locator('#cloudChip').inner_text()).strip(), '⚠ Offline — will sync')
    await B.evaluate("upsert('adjustments',{id:'ad1',date:today(),pid:DB.products[1].id,qty:3,reason:'Excess found',createdAt:new Date().toISOString()})"); await B.wait_for_timeout(2800)
    OFFLINE.discard('A'); await A.evaluate("srvSyncNow()"); await A.wait_for_timeout(1500); await B.evaluate("srvSyncNow()"); await B.wait_for_timeout(1000)
    check('both changes on server', ('e1' in srvdocs('expenses'), 'ad1' in srvdocs('adjustments')), (True,True))
    check('A has B adjustment', await A.evaluate("DB.adjustments.length"), 1); check('B has A expense', await B.evaluate("DB.expenses.length"), 1)
    # admin deletes -> propagates
    await A.evaluate("removeRec('payments','p1')"); await A.wait_for_timeout(2800); await B.evaluate("srvSyncNow()"); await B.wait_for_timeout(800)
    check('admin delete reached B', await B.evaluate("DB.payments.length"), 0)
    # same record edited on both: newest wins
    OFFLINE.add('B'); await B.evaluate("upsert('parties',{...byId('parties','c1'),phone:'0111'})"); await B.wait_for_timeout(300)
    await A.evaluate("upsert('parties',{...byId('parties','c1'),phone:'0222'})"); await A.wait_for_timeout(2800)
    OFFLINE.discard('B'); await B.evaluate("srvSyncNow()"); await B.wait_for_timeout(1200); await A.evaluate("srvSyncNow()"); await A.wait_for_timeout(800)
    check('newest edit wins (B)', await B.evaluate("byId('parties','c1').phone"), '0222'); check('newest edit wins (A)', await A.evaluate("byId('parties','c1').phone"), '0222')
    # user management through server
    await A.evaluate("go('users')"); await A.wait_for_timeout(300)
    await A.click('#view button:has-text("Add User")'); await A.wait_for_timeout(200)
    ins=A.locator('.modal .fgrid input.inp'); await ins.nth(0).fill('Karim Salesman'); await ins.nth(1).fill('karim'); await ins.nth(2).fill('k1234')
    await A.click('.modal [data-submit]'); await A.wait_for_timeout(800)
    check('new user saved on server', 'karim' in S['users'], True)
    C=await device('C','karim','k1234'); await close(C); await C.wait_for_timeout(1200)
    check('new user can sign in on another computer', await C.evaluate("ME&&ME.username"), 'karim')
    # rename a user from Users & Access
    await A.evaluate("go('users')"); await A.wait_for_timeout(300)
    await A.locator('#view tr',has_text='User 5').locator('button:has-text("✏️")').click(); await A.wait_for_timeout(200)
    ins=A.locator('.modal .fgrid input.inp'); await ins.nth(1).fill('rahim'); await A.click('.modal [data-submit]'); await A.wait_for_timeout(800)
    check('username renamed on server', ('rahim' in S['users'], 'user5' in S['users']), (True,False))
    check('renamed user listed', await A.evaluate("DB.users.some(u=>u.username==='rahim')"), True)
    D=await device('D','rahim','bappy1234'); await close(D); await D.wait_for_timeout(800)
    check('renamed user signs in with new username', await D.evaluate("ME&&ME.username"), 'rahim')
    # admin renames self -> stays signed in
    await A.evaluate("go('users')"); await A.wait_for_timeout(300)
    await A.locator('#view tr',has_text='Fazle Rabbi Bappy').locator('button:has-text("✏️")').click(); await A.wait_for_timeout(200)
    ins=A.locator('.modal .fgrid input.inp'); await ins.nth(1).fill('bappy'); await A.click('.modal [data-submit]'); await A.wait_for_timeout(900)
    check('admin renamed self, still signed in', await A.evaluate("ME&&ME.username"), 'bappy')
    await A.evaluate("upsert('expenses',{id:'eR',date:today(),scope:'outlet',headId:'h1',amount:50,acc:'a_cash',createdAt:new Date().toISOString()})"); await A.wait_for_timeout(2800)
    check('sync still works after self-rename', 'eR' in srvdocs('expenses'), True)
    # disable user1 on A -> B logged out at next sync
    await A.evaluate("srvUserSave({id:'user1',username:'user1',name:'User 1',role:'user',active:false,perms:{}})"); await A.wait_for_timeout(500)
    await B.evaluate("LAST_USERS=0;srvSyncNow()"); await B.wait_for_timeout(1200)
    check('disabled user signed out', await B.evaluate("!!ME"), False)
    # change own password via UI
    await A.evaluate("changePw()"); await A.wait_for_timeout(200)
    pw_=A.locator('.modal input[type=password]'); await pw_.nth(0).fill('bappy1234'); await pw_.nth(1).fill('Shahin#2026'); await pw_.nth(2).fill('Shahin#2026'); await A.click('.modal [data-submit]'); await A.wait_for_timeout(600)
    check('password changed on server', S['users']['bappy']['pw']==H('Shahin#2026') and not S['users']['bappy']['must'], True)
    # offline login on a used computer with the NEW password works, with an unknown user fails
    await A.evaluate("logout()"); await A.wait_for_timeout(600); OFFLINE.add('A')
    await sign(A,'bappy','Shahin#2026'); check('offline login on used computer', await A.evaluate("ME&&ME.username"), 'bappy')
    await A.evaluate("upsert('expenses',{id:'eOff',date:today(),scope:'outlet',headId:'h1',amount:111,acc:'a_cash',createdAt:new Date().toISOString()})")
    check('no cloud sign-in asked (chip says offline)', (await A.locator('#cloudChip').inner_text()).strip(), '⚠ Offline — will sync')
    OFFLINE.discard('A'); await A.evaluate("srvReconnect()"); await A.wait_for_timeout(3500)
    check('reconnected by itself when internet returned', await A.evaluate("srvLive()"), True)
    check('offline entry uploaded automatically', 'eOff' in srvdocs('expenses'), True); OFFLINE.add('A')
    await A.evaluate("logout()"); await A.wait_for_timeout(300); await sign(A,'user7','bappy1234'); check('offline login refused for user never signed in here', await A.evaluate("!!ME"), False)
    OFFLINE.discard('A'); await sign(A,'bappy','Shahin#2026'); await A.wait_for_timeout(800)
    # server backup + restore
    await A.evaluate("go('settings/cloud')"); await A.wait_for_timeout(600)
    await A.click('#view button:has-text("Backup on server now")'); await A.wait_for_timeout(600)
    check('server backup made', len(S['backups'])>=1, True)
    await A.evaluate("upsert('expenses',{id:'e9',date:today(),scope:'outlet',headId:'h1',amount:999,acc:'a_cash',createdAt:new Date().toISOString()})"); await A.wait_for_timeout(2800)
    await A.evaluate("go('settings/cloud')"); await A.wait_for_timeout(700)
    await A.locator('#view .card:has-text("Server Backups") tbody tr').last.locator('button:has-text("Restore")').click(); await A.wait_for_timeout(200)
    async with A.expect_download() as dl: await A.click('.modal .danger')
    await A.wait_for_timeout(1500)
    check('restore removed later expense', await A.evaluate("DB.expenses.some(e=>e.id==='e9')"), False)
    # Bangla server page
    await A.evaluate("DB.settings.lang='bn';renderApp();go('settings/cloud')"); await A.wait_for_timeout(500)
    check('Bangla server page', 'সার্ভার' in await A.locator('#view').inner_text(), True)
    await A.evaluate("DB.settings.lang='en';renderApp()")
    check('lang is local only (not on server)', 'lang' in S['docs'][('meta','settings')]['d'], False)
    print('\n'.join(PASS));print('\n'.join(FAIL) or 'NO FAILURES');print('ERRORS',errs);print(f'TOTAL {len(PASS)} passed, {len(FAIL)} failed')
    await b.close()
asyncio.run(main())
