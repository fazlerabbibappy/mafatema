import asyncio, json, re, time, uuid
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
import os
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','MA-FATEMA-DMS.html'))
HOST='wbjjlrghbvzffcpzjmxm.supabase.co'
PASS=[];FAIL=[]
def check(n,g,e):(PASS if g==e else FAIL).append(f"{'OK ' if g==e else 'XX '}{n}: got {g} expected {e}")
# ---------- fake Supabase (Auth + PostgREST subset) ----------
S={'users':{},'tokens':{},'row':None,'backups':[],'calls':0,'confirm':False}
def uid_of(req):
    a=req.headers.get('authorization','');tok=a.replace('Bearer ','')
    return S['tokens'].get(tok)
def sess(u):
    tok='tok-'+uuid.uuid4().hex;S['tokens'][tok]=u['id']
    return {'access_token':tok,'refresh_token':'ref-'+u['id'],'expires_in':3600,'user':{'id':u['id'],'email':u['email']}}
OFFLINE=set()
async def handler(route,request,dev):
    if dev in OFFLINE: return await route.abort('internetdisconnected')
    S['calls']+=1
    u=urlparse(request.url);p=u.path;q=parse_qs(u.query);m=request.method
    body=request.post_data or ''
    def ok(obj,status=200): return route.fulfill(status=status,content_type='application/json',body=json.dumps(obj),headers={'access-control-allow-origin':'*'})
    if p=='/auth/v1/signup':
        d=json.loads(body)
        if d['email'] in S['users']: return await ok({'msg':'User already registered'},422)
        usr={'id':str(uuid.uuid4()),'email':d['email'],'pw':d['password']};S['users'][d['email']]=usr
        if S['confirm']: return await ok({'id':usr['id'],'email':usr['email']})
        return await ok(sess(usr))
    if p=='/auth/v1/token':
        d=json.loads(body)
        if q['grant_type'][0]=='password':
            usr=S['users'].get(d['email'])
            if not usr or usr['pw']!=d['password']: return await ok({'error_description':'Invalid login credentials'},400)
            return await ok(sess(usr))
        rid=d['refresh_token'].replace('ref-','');usr=[x for x in S['users'].values() if x['id']==rid]
        return await ok(sess(usr[0])) if usr else await ok({'error_description':'bad refresh'},400)
    if p=='/auth/v1/logout': return await route.fulfill(status=204,body='')
    me=uid_of(request)
    if me is None: return await ok({'message':'JWT expired'},401)
    if p=='/rest/v1/shop_data':
        r=S['row']
        if not r or r['owner']!=me: return await ok([])
        sel=q['select'][0].split(',');return await ok([{k:r[k] for k in sel}])
    if p=='/rest/v1/rpc/save_shop_data':
        d=json.loads(body);r=S['row']
        if r and r['owner']==me:
            if r['version']!=d['p_version']: return await ok(-1)
            r.update(data=d['p_data'],version=r['version']+1,updated_at=time.strftime('%Y-%m-%dT%H:%M:%SZ'),updated_by=d['p_by']);return await ok(r['version'])
        S['row']={'owner':me,'data':d['p_data'],'version':1,'updated_at':time.strftime('%Y-%m-%dT%H:%M:%SZ'),'updated_by':d['p_by']};return await ok(1)
    if p=='/rest/v1/shop_backups':
        if m=='POST':
            d=json.loads(body);S['backups'].append({'id':len(S['backups'])+1,'owner':me,'created_at':time.strftime('%Y-%m-%dT%H:%M:%SZ'),**d});return await route.fulfill(status=201,body='')
        if m=='DELETE': return await route.fulfill(status=204,body='')
        rows=[b for b in S['backups'] if b['owner']==me]
        if 'id' in q: rows=[b for b in rows if 'eq.'+str(b['id'])==q['id'][0]]
        if 'offset' in q: rows=rows[::-1][int(q['offset'][0]):]
        sel=q['select'][0].split(',');return await ok([{k:b.get(k) for k in sel} for b in rows[::-1]])
    return await ok({'message':'not mocked '+p},404)

async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    errs=[]
    async def device(name):
        ctx=await b.new_context(viewport={'width':1366,'height':860},accept_downloads=True)
        await ctx.route(re.compile(r'https://'+re.escape(HOST)+'/.*'),lambda route,req: handler(route,req,name))
        pg=await ctx.new_page();pg.on('pageerror',lambda e:errs.append(name+' '+str(e)))
        pg.on('console',lambda m_:errs.append(name+' console '+m_.text) if m_.type=='error' else None)
        await pg.goto(URL);await pg.wait_for_timeout(400)
        await pg.fill('input[autocomplete=username]','fazlerabbibappy');await pg.fill('input[type=password]','bappy1234');await pg.keyboard.press('Enter');await pg.wait_for_timeout(300)
        return pg
    A=await device('A')
    check('A chip shows cloud off', (await A.locator('#cloudChip').inner_text()).strip(), '☁ Cloud off')
    # --- A creates cloud account (first connect, empty cloud -> upload)
    await A.evaluate("go('settings/cloud')");await A.wait_for_timeout(300)
    await A.fill('#view input[type=email]','mafatema.shop@gmail.com');await A.fill('#view input[type=password]','Shop@2026')
    await A.click('#view button:has-text("Create cloud account")');await A.wait_for_timeout(1200)
    check('cloud row created v1', S['row'] and S['row']['version'], 1)
    check('uploaded products', len(S['row']['data']['products'])>=400, True)
    check('font data not uploaded', 'bnFontData' in S['row']['data']['settings'], False)
    check('A chip synced', (await A.locator('#cloudChip').inner_text()).strip(), '☁ Synced')
    # --- A makes a sale -> auto push
    await A.evaluate("""DB.parties.push({id:'c1',type:'customer',name:'Karim Traders',opening:0,createdAt:new Date().toISOString()});
      upsert('vouchers',{id:'v1',kind:'sale',no:'INV-00001',date:today(),partyId:'c1',items:[{pid:DB.products[0].id,qty:2,rate:1000,amount:2000}],subtotal:2000,discount:0,carrying:0,labour:0,total:2000,paid:0,acc:'a_cash',createdAt:new Date().toISOString(),createdBy:'fazlerabbibappy'})""")
    await A.wait_for_timeout(3500)
    check('sale pushed (v2)', S['row']['version'], 2); check('cloud has sale', [v['no'] for v in S['row']['data']['vouchers']], ['INV-00001'])
    check('daily cloud backup created', len(S['backups'])>=1, True)
    # --- Device B joins: wrong password, then right -> choose cloud data
    B=await device('B')
    await B.evaluate("go('settings/cloud')");await B.wait_for_timeout(300)
    await B.fill('#view input[type=email]','mafatema.shop@gmail.com');await B.fill('#view input[type=password]','wrong')
    await B.click('#view button:has-text("Sign in to cloud")');await B.wait_for_timeout(500)
    check('B wrong cloud password rejected', await B.evaluate("clOn()"), False)
    await B.fill('#view input[type=password]','Shop@2026');await B.click('#view button:has-text("Sign in to cloud")');await B.wait_for_timeout(800)
    check('B asked what to do (cloud has data)', await B.locator('.modal:has-text("Cloud already has data")').count(), 1)
    async with B.expect_download() as dl: await B.click('.modal button:has-text("Use cloud data")')
    d=await dl.value; check('B safety Excel backup before replacing', d.suggested_filename.endswith('.xlsx'), True)
    await B.wait_for_timeout(800)
    check('B received sale from A', await B.evaluate("DB.vouchers.map(v=>v.no).join(',')"), 'INV-00001')
    check('B party balance', await B.evaluate("partyBalance('c1')"), 2000)
    # --- simultaneous work: A offline adds expense; B adds payment online
    OFFLINE.add('A')
    await A.evaluate("upsert('expenses',{id:'e1',date:today(),scope:'outlet',headId:'h0',amount:5000,acc:'a_cash',createdAt:new Date().toISOString()})")
    await A.wait_for_timeout(3500)
    check('A shows offline', (await A.locator('#cloudChip').inner_text()).strip(), '⚠ Offline — will sync')
    await B.evaluate("upsert('payments',{id:'p1',type:'receive',no:'MR-00001',date:today(),partyId:'c1',amount:1500,discount:0,acc:'a_cash',createdAt:new Date().toISOString()})")
    await B.wait_for_timeout(3500)
    V3=S['row']['version']; check('B payment pushed', V3>=3, True)
    OFFLINE.discard('A'); await A.evaluate("clPull()"); await A.wait_for_timeout(1500)
    check('A merged & pushed after reconnect', S['row']['version']>V3, True)
    check('cloud has expense + payment', (len(S['row']['data']['expenses']),len(S['row']['data']['payments'])), (1,1))
    check('A has B payment', await A.evaluate("DB.payments.length"), 1)
    await B.evaluate("clPull()"); await B.wait_for_timeout(800)
    check('B has A expense', await B.evaluate("DB.expenses.length"), 1)
    check('B balance after merge', await B.evaluate("partyBalance('c1')"), 500)
    # --- delete on A propagates to B
    await A.evaluate("removeRec('payments','p1')"); await A.wait_for_timeout(3500)
    await B.evaluate("clPull()"); await B.wait_for_timeout(800)
    check('delete propagated to B', await B.evaluate("DB.payments.length"), 0)
    check('deleted item in B trash', await B.evaluate("DB.trash.some(x=>x.rec.id==='p1')"), True)
    # --- same record edited on both: newest wins
    OFFLINE.add('B')
    await B.evaluate("const p={...byId('parties','c1'),phone:'0111'};upsert('parties',p)"); await B.wait_for_timeout(300)
    await A.evaluate("const p={...byId('parties','c1'),phone:'0222'};upsert('parties',p)"); await A.wait_for_timeout(3500)
    OFFLINE.discard('B'); await B.evaluate("clPull()"); await B.wait_for_timeout(1500); await A.evaluate("clPull()"); await A.wait_for_timeout(800)
    check('edit conflict: newest edit wins on B', await B.evaluate("byId('parties','c1').phone"), '0222')
    check('edit conflict: same on A', await A.evaluate("byId('parties','c1').phone"), '0222')
    # --- user disabled on A -> logged out on B
    await A.evaluate("const u={...byId('users','u_user1'),active:false};upsert('users',u)"); await A.wait_for_timeout(3500)
    await B.evaluate("clPull()"); await B.wait_for_timeout(800)
    check('user change synced', await B.evaluate("byId('users','u_user1').active"), False)
    # --- busy form protection: B typing a sale when data arrives
    await B.evaluate("go('voucher/sale')"); await B.wait_for_timeout(300); await B.keyboard.type('shah')
    await A.evaluate("upsert('expenses',{id:'e2',date:today(),scope:'outlet',headId:'h1',amount:700,acc:'a_cash',createdAt:new Date().toISOString()})"); await A.wait_for_timeout(3500)
    await B.evaluate("clPull()"); await B.wait_for_timeout(800)
    check('B form not wiped while typing', await B.evaluate("document.querySelector('.vitems .combo-in').value"), 'shah')
    check('B still got new data', await B.evaluate("DB.expenses.length"), 2)
    # --- cloud settings page, backups list, restore
    await B.keyboard.press('Escape'); await B.evaluate("go('settings/cloud')"); await B.wait_for_timeout(800)
    check('cloud backups listed', await B.locator('#view .card:has-text("Cloud Backups") tbody tr').count()>=1, True)
    await B.click('#view button:has-text("Backup to cloud now")'); await B.wait_for_timeout(600)
    check('manual cloud backup', any('Manual' in (x.get('note') or '') for x in S['backups']), True)
    # --- sign out / Bangla UI
    await B.evaluate("DB.settings.lang='bn';renderApp();go('settings/cloud')"); await B.wait_for_timeout(500)
    check('Bangla cloud page', 'ক্লাউড সিঙ্ক' in await B.locator('#view').inner_text(), True)
    await B.evaluate("DB.settings.lang='en';renderApp()")
    # --- email confirmation path
    S['confirm']=True
    C=await device('C'); await C.evaluate("go('settings/cloud')"); await C.wait_for_timeout(300)
    await C.fill('#view input[type=email]','other@shop.com'); await C.fill('#view input[type=password]','abcdef'); await C.click('#view button:has-text("Create cloud account")'); await C.wait_for_timeout(600)
    check('confirm-email message shown', await C.locator('.modal:has-text("Confirm your email")').count(), 1)
    # --- full app regression quick: reload A keeps cloud session
    await A.reload(); await A.wait_for_timeout(1200)
    check('A cloud session survives reload', await A.evaluate("clOn()"), True)
    print('\n'.join(PASS)); print('\n'.join(FAIL) or 'NO FAILURES'); print('ERRORS',errs); print(f'TOTAL {len(PASS)} passed, {len(FAIL)} failed')
    await b.close()
asyncio.run(main())
