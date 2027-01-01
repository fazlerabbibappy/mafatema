import asyncio, re, json, sys
from playwright.async_api import async_playwright
import os
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','MA-FATEMA-DMS.html'))
FAIL=[]; PASS=[]
def check(name, got, exp, tol=0.02):
    ok = abs(float(got)-float(exp))<=tol if isinstance(exp,(int,float)) else got==exp
    (PASS if ok else FAIL).append(f"{'OK ' if ok else 'XX '}{name}: got {got} expected {exp}")

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':1366,'height':860},accept_downloads=True)
    pg=await ctx.new_page()
    errs=[]
    pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e)))
    pg.on('console',lambda m:errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    await pg.add_init_script("window.print=()=>{window.__printed=(window.__printed||0)+1}")
    await pg.goto(URL); await pg.evaluate("localStorage.clear();sessionStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(600)
    E=pg.evaluate
    W=lambda ms=150: pg.wait_for_timeout(ms)

    # ---------- helpers ----------
    def fld(label, scope='.modal'):
        return pg.locator(f"{scope} label.fld").filter(has=pg.locator("span", has_text=re.compile('^'+re.escape(label)+r'( \*)?$'))).first
    async def setf(label, value, scope='.modal'):
        L=fld(label,scope); el=L.locator('input:not([type=checkbox]),select,textarea').first
        tag=await el.evaluate("e=>e.tagName+'|'+e.className")
        if tag.startswith('SELECT'): await el.select_option(value)
        elif 'combo-in' in tag:
            await el.click(); await el.fill(''); await pg.keyboard.type(value); await W(80); await pg.keyboard.press('Enter'); await W(60)
        else:
            await el.fill(str(value)); await el.dispatch_event('input')
    async def save_modal():
        await pg.locator('.ov').last.locator('.mf [data-submit]').click(); await W(200)
    async def close_popups():
        for _ in range(3):
            if await pg.locator('.ov').count(): await pg.keyboard.press('Escape'); await W(80)
    async def go(r): await close_popups(); await E(f"go('{r}')"); await W(250)

    # ---------- LOGIN via UI ----------
    await pg.fill('input[autocomplete=username]','fazlerabbibappy'); await pg.fill('input[type=password]','wrong'); await pg.keyboard.press('Enter'); await W(2500)
    check('wrong password rejected', await E("!!ME"), False)
    await pg.fill('input[type=password]','bappy1234'); await pg.keyboard.press('Enter'); await W(2500)
    check('admin login', await E("ME&&ME.username"), 'fazlerabbibappy')
    check('no automatic catalog', await E("DB.products.length"), 0)
    check("labour default 500 per 1000 kg", await E("[DB.settings.labourRate,DB.settings.labourKg].join()"), "500,1000")
    await E("DB.settings.labourAuto=false;save()")  # exact-total checks below assume no labour
    await E("loadCatalog();kgMigrate();save();renderApp()"); await W(300)
    check('catalog can still be loaded on purpose', await E("DB.products.length>=400"), True)
    check('10 users + 2 admins', await E("DB.users.length"), 12)
    check('default logo set', await E("DB.settings.invoice.logo===DEFAULT_LOGO"), True)

    A="BSRM Xtreme B500CWR 10mm"; B="Shah Cement PCC 50 kg Bag"
    # ---------- OPENING: accounts ----------
    await go('accounts')
    for name,amt in [('Main Outlet Cash',200000),('Al-Arafah Islami Bank',1000000)]:
        row=pg.locator('#view tr',has_text=name).last
        await row.locator('button[title=Edit]').click(); await W(150)
        await setf('Opening Balance',amt); await setf('Opening Date','2026-11-01'); await save_modal()
    check('cash opening', await E("accBalances()['a_cash']"), 200000)
    # ---------- OPENING: stock via Opening Stock page ----------
    await go('opening-stock')
    await pg.fill('#view .page input[type=date]','2026-11-01')
    for name,q,r in [(A,10,90000),(B,500,500)]:
        await pg.fill('#view input.search',name); await W(100)
        tr=pg.locator('#view tbody tr:visible').filter(has_text=name).first
        ins=tr.locator('input'); await ins.nth(0).fill(str(q)); await ins.nth(0).dispatch_event('input'); await ins.nth(1).fill(str(r)); await ins.nth(1).dispatch_event('input')
    await pg.locator('#view [data-submit]').click(); await W(200)
    check('opening stock A', await E(f"stockOf(DB.products.find(p=>p.name==='{A}').id)"), 10)
    # ---------- PARTIES via UI ----------
    async def add_party(route,name,phone,addr,amt,typ):
        await go(route); await pg.click('#view button:has-text("Add New")'); await W(150)
        await setf('Name',name); await setf('Mobile',phone); await setf('Address / Location',addr)
        if amt: await setf('Opening Amount',amt); await setf('Balance Type',typ); await setf('Opening Date','2026-11-01')
        await save_modal()
    await add_party('parties/customer','Karim Traders','01711000001','Mirpur 10',50000,'dr')
    await add_party('parties/supplier','BSRM Steels Ltd','01811000002','Chattogram',300000,'cr')
    await add_party('parties/supplier','Shah Cement Ltd','01911000003','Narayanganj',0,'cr')
    pid=lambda n: E(f"DB.parties.find(p=>p.name==='{n}').id")
    C1=await pid('Karim Traders'); S1=await pid('BSRM Steels Ltd'); S2=await pid('Shah Cement Ltd')
    check('C1 opening', await E(f"partyBalance('{C1}')"), 50000); check('S1 opening', await E(f"partyBalance('{S1}')"), -300000)
    # duplicate party prevented
    await go('parties/customer'); await pg.click('#view button:has-text("Add New")'); await W(120); await setf('Name','Karim Traders'); await save_modal()
    check('duplicate party blocked', await E("DB.parties.filter(p=>p.name==='Karim Traders').length"), 1); await close_popups()

    # ---------- VOUCHER helper (keyboard) ----------
    async def voucher(kind, party, items, disc=0, car=0, lab=0, paid=0, acc=None, comm=None, extra=None):
        await go('voucher/'+kind)
        first=True
        for (prod,q,r) in items:
            if not first:
                pass
            await pg.keyboard.type(prod); await W(120); await pg.keyboard.press('Enter'); await W(60)
            await pg.keyboard.type(str(q)); await pg.keyboard.press('Enter')
            await pg.keyboard.press('Control+a'); await pg.keyboard.type(str(r)); await W(40); await pg.keyboard.press('Enter'); await W(80)
            first=False
        if party:
            await pg.locator('.vhead .combo-in').click(); await pg.keyboard.type(party); await W(100); await pg.keyboard.press('Enter'); await W(80)
        if extra: await extra()
        for sel,v in [('#v-disc',disc),('#v-car',car),('#v-lab',lab)]:
            if v: await pg.fill(sel,str(v)); await pg.dispatch_event(sel,'input')
        if comm:
            ct,cr,cm=comm; await pg.locator('.tot select').nth(0).select_option(ct); i=pg.locator('.tot input.r').nth(3); await i.fill(str(cr)); await i.dispatch_event('input'); await pg.locator('.tot select').nth(1).select_option(cm)
        if paid: await pg.fill('#v-paid',str(paid)); await pg.dispatch_event('#v-paid','input')
        if acc:
            c=pg.locator('.tot .combo-in').last; await c.click(); await c.fill(''); await pg.keyboard.type(acc); await W(80); await pg.keyboard.press('Enter')
        await pg.locator('.page [data-submit]').click(); await W(350)
        popup=await pg.locator('.ov').count()
        return popup
    pop=await voucher('purchase','BSRM Steels',[('bsrm xtreme b500cwr 10mm',20,92000)],car=5000,paid=500000,acc='Al-Arafah',comm=('unit',500,'now'))
    check('print popup after purchase save', pop>0, True)
    await voucher('purchase','Shah Cement Ltd',[('shah cement pcc',1000,510)],comm=('pct',2,'later'))
    await voucher('pret','Shah Cement Ltd',[('shah cement pcc',50,510)])
    await voucher('sale','Karim',[('bsrm xtreme b500cwr 10mm',5,98000),('shah cement pcc',200,560)],disc=2000,car=3000,paid=100000)
    async def walkin():
        await pg.fill('input[placeholder="Customer name"]','Rahim Mia'); await pg.fill('input[placeholder="Mobile"]','01700111222')
    await voucher('sale',None,[('shah cement pcc',100,570)],paid=57000,extra=walkin)
    await voucher('sret','Karim',[('shah cement pcc',20,560)])
    V=json.loads(await E("JSON.stringify(DB.vouchers.map(v=>({k:v.kind,no:v.no,t:v.total,p:v.paid,c:v.commission||0,cn:v.custName||'',n:v.items.length})))"))
    print(V)
    check('purchase1 total (comm deducted)', V[0]['t'], 1835000); check('purchase1 commission', V[0]['c'], 10000)
    check('purchase2 total', V[1]['t'], 510000); check('purchase2 commission later', V[1]['c'], 10200)
    check('purchase return', V[2]['t'], 25500); check('sale1 total', V[3]['t'], 603000); check('sale1 items', V[3]['n'], 2)
    check('walk-in sale name', V[4]['cn'], 'Rahim Mia'); check('sales return', V[5]['t'], 11200)
    check('invoice numbering', [v['no'] for v in V], ['PUR-00001','PUR-00002','PR-00001','INV-00001','INV-00002','SR-00001'])

    # ---------- PAYMENTS via UI ----------
    async def pay(kind, party, amt, disc=0, acc=None):
        await go('payments'); await pg.click('#view button:has-text("'+('Receive from Customer' if kind=='receive' else 'Pay to Supplier')+'")'); await W(150)
        await pg.keyboard.type(party); await W(100); await pg.keyboard.press('Enter'); await W(80)
        check(f'no auto-save after picking party ({party})', await E("DB.payments.length"), PAYN[0])
        await setf('Amount',amt)
        if disc: await setf('Discount / Adjustment',disc)
        if acc: await setf('Account',acc)
        await save_modal(); await W(200); PAYN[0]+=1
        return await pg.locator('.ov').count()
    PAYN=[0]
    rp=await pay('receive','Karim',200000,1000,'Al-Arafah')
    check('money receipt popup after payment', rp>0, True)
    await pay('pay','BSRM Steels',400000,0,'Al-Arafah')

    # ---------- COMMISSION settle ----------
    check('commission pending S2', await E(f"commPendingOf('{S2}')"), 10200)
    await go('commission'); await pg.click('#view button:has-text("Settle")'); await W(150); await save_modal()
    check('commission pending after settle', await E(f"commPendingOf('{S2}')"), 0)

    # ---------- EXPENSES ----------
    async def expense(head, amt, acc='Main Outlet', scope=None):
        await go('expenses'); await pg.click('#view button:has-text("Add Expense / Earning")'); await W(150)
        if scope: await setf('Business / Outlet',scope)
        await setf('Expense Head',head); await setf('Amount',amt); await setf('Paid from Account',acc); await save_modal()
    await expense('Shop Rent',20000); await expense('Commission / Other',-3000)
    # ---------- STAFF + SALARY ----------
    await go('staff'); await pg.click('#view button:has-text("Add New")'); await W(120)
    await setf('Name','Rafiq'); await setf('Designation','Salesman'); await setf('Monthly Basic Salary',15000); await setf('Fixed Allowance',2000); await save_modal()
    await go('salary'); tr=pg.locator('#view tbody tr').first; ins=tr.locator('input.inp')
    await ins.nth(4).fill('500'); await ins.nth(4).dispatch_event('input')
    await tr.locator('button[title="Pay full"]').click(); await pg.locator('#view [data-submit]').click(); await W(200)
    check('salary posted to expense', await E("sum(DB.expenses.filter(e=>e.headId==='h_salary'),e=>e.amount)"), 16500)
    # ---------- LOANS ----------
    async def loan(kind,name,amt,acc):
        await go('loans'); await pg.click('#view button:has-text("Add New")'); await W(150)
        await setf('Loan Type',kind); await setf('Lender / Borrower',name); await setf('Principal Amount',amt); await setf('Received into / Paid from Account',acc); await save_modal()
    await loan('taken','Al-Arafah Islami Bank (Loan)',1000000,'Al-Arafah'); await loan('given','Jamal',100000,'Main Outlet')
    async def loanpay(name,pr,pf):
        await go('loans'); await pg.locator('#view tr',has_text=name).locator('button[title="Add Installment / Payment"]').click(); await W(150)
        await setf('Principal Amount',pr); await setf('Profit / Interest Amount',pf); await save_modal()
    await loanpay('Al-Arafah Islami Bank (Loan)',50000,8000); await loanpay('Jamal',20000,1000)
    check('loan outstanding taken', await E("loanStatus(DB.loans.find(l=>l.kind==='taken')).outstanding"), 950000)
    check('loan outstanding given', await E("loanStatus(DB.loans.find(l=>l.kind==='given')).outstanding"), 80000)
    # ---------- TRANSFERS ----------
    async def tr_(btn_text, fields):
        await go('accounts'); await pg.click(f'#view .ph button:has-text("{btn_text}")'); await W(150)
        for k,v in fields: await setf(k,v)
        await save_modal()
    await tr_('Shift Funds',[('From Fund','Main Outlet'),('To Fund','Al-Arafah'),('Amount',50000)])
    await tr_('Withdraw',[('Withdraw from','Main Outlet'),('Amount',10000)])
    await tr_('Deposit',[('Deposit into','Main Outlet'),('Amount',30000)])
    # ---------- SIDE BUSINESS ----------
    await go('side/sb_stock'); await pg.click('#view .tab:has-text("Items")'); await W(150)
    await pg.click('#view button:has-text("Add New")'); await W(150)
    await setf('Item Name','BEXIMCO'); await setf('Unit','Share'); await setf('Opening Qty',100); await setf('Opening Rate (cost)',120); await setf('Opening Date','2026-11-01'); await save_modal()
    async def side(btn_text, typ, item=None, q=None, r=None, ch=None, amt=None, acc='Al-Arafah'):
        await go('side/sb_stock'); await pg.click(f'#view .ph button:has-text("{btn_text}")'); await W(150)
        await setf('Type',typ)
        if item: await setf('Item',item); await setf('Quantity',q); await setf('Rate',r)
        if ch: await setf('Charges / Commission',ch)
        if amt: await setf('Amount',amt)
        await setf('Fund Account (Outlet / Bank)',acc); await save_modal()
    await side('Buy','buy','BEXIMCO',200,130,100); await side('Sell','sell','BEXIMCO',150,150,90); await side('Fund In / Out','income',amt=2000)
    await expense('Other Expense',500,'Al-Arafah','sb_stock')
    sc=json.loads(await E("JSON.stringify(sideCalc('sb_stock'))"))
    check('side holding qty', sc['st'][list(sc['st'].keys())[0]]['qty'], 150); check('side holding cost', sc['hold'], 19050)
    check('side realized profit', sc['realized'], 3360); check('side net profit', sc['net'], 4860)
    # sell more than holding warning
    # ---------- CORE BALANCE CHECKS ----------
    pa=lambda n: E(f"DB.products.find(p=>p.name==='{n}').id")
    PA=await pa(A); PB=await pa(B)
    check('stock A', await E(f"stockOf('{PA}')"), 25); check('stock B', await E(f"stockOf('{PB}')"), 1170)
    check('avg cost A', await E(f"costMap()['{PA}']"), 91333.33, 0.01); check('avg cost B', await E(f"costMap()['{PB}']"), 506.67, 0.01)
    check('C1 balance', await E(f"partyBalance('{C1}')"), 340800); check('S1 balance', await E(f"partyBalance('{S1}')"), -1235000)
    check('S2 balance', await E(f"partyBalance('{S2}')"), -474300); check('walk-in balance', await E("partyBalance('p_walk')"), 0)
    check('cash balance', await E("accBalances()['a_cash']"), 214500); check('bank balance', await E("accBalances()['a_aibl']"), 1289810)

    # ---------- REPORTS: run every report via UI ----------
    keys=await E("REPORTS.map(r=>r.k)")
    bad=[]
    for k in keys:
        f={'custLedger':f"{{party:'{C1}',preset:'all'}}",'suppLedger':f"{{party:'{S1}',preset:'all'}}",'productHistory':f"{{product:'{PA}',preset:'all'}}",'loanStmt':"{loan:DB.loans[0].id,preset:'all'}",'salary':"{month:today().slice(0,7)}"}.get(k,"{preset:'all'}")
        await close_popups(); await E(f"openReport('{k}',{f})"); await W(160)
        if not await pg.locator('#view .tb').count(): bad.append(k); continue
        rows=await pg.locator('#view .tb tbody tr').count()
        txt=await pg.locator('#view .tb tbody').inner_text()
        if 'NaN' in txt or 'undefined' in txt: bad.append(k+'(NaN/undefined)')
        if rows==0: bad.append(k+'(0 rows)')
        # print + csv
        await pg.click('#view button:has-text("Print")'); await W(80)
        async with pg.expect_download() as dl: await pg.click('#view button:has-text("Excel")')
        d=await dl.value
        if not d.suggested_filename.endswith('.xlsx'): bad.append(k+'(xlsx)')
        else:
            fp=f'/tmp/x_{k}.xlsx'; await d.save_as(fp)
            try:
                import openpyxl; wb=openpyxl.load_workbook(fp); ws=wb.worksheets[0]
                if ws.max_row<2: bad.append(k+'(xlsx empty)')
            except Exception as ex: bad.append(k+'(xlsx invalid '+str(ex)[:60]+')')
        async with pg.expect_download() as dl: await pg.click('#view button:has-text("CSV")')
        d=await dl.value
        if not d.suggested_filename.endswith('.csv'): bad.append(k+'(csv)')
    check('all reports render, print & export', bad, [])
    print('reports tested:',len(keys))
    def tbl_last(): return pg.locator('#view .tb')
    await E("openReport('pnl',{preset:'all'})"); await W(200)
    pnl=await pg.locator('#view .tb').inner_text()
    m=re.search(r'Total Net Profit \(all businesses\)\s+([-\d,\.]+)',pnl); check('P&L total net profit', float(m.group(1).replace(',','')) if m else None, 34826.67, 0.02)
    m=re.search(r'Net Profit — Main Outlet\s+([-\d,\.]+)',pnl); check('P&L outlet net profit', float(m.group(1).replace(',','')) if m else None, 29966.67, 0.02)
    await E(f"openReport('custLedger',{{party:'{C1}',preset:'all'}})"); await W(200)
    led=await pg.locator('#view .tb tbody tr').last.inner_text(); check('customer ledger closing', led.strip().split('\t')[-1], '3,40,800.00 Dr')
    await E("openReport('stock',{preset:'all'})"); await W(200)
    st=await pg.locator('#view .tb tbody tr',has_text=A).inner_text(); check('stock summary A closing', st.split('\t')[6], '25')
    await E("openReport('cashbook',{account:'a_aibl',preset:'all'})"); await W(200)
    cb=await pg.locator('#view .tb tbody tr').last.inner_text(); check('bank book closing', cb.split('\t')[-1], '12,89,810.00')
    await E("openReport('expHead',{preset:'all',heads:['h0','h_salary']})"); await W(200)
    eh=await pg.locator('#view .tb tfoot').inner_text(); check('expense head filter total', '36,500.00' in eh, True)
    await E("openReport('commSupplier',{preset:'all'})"); await W(150)
    cs=await pg.locator('#view .tb tfoot').inner_text(); check('commission report total later', '10,200.00' in cs, True)

    # ---------- EDIT -> history; DELETE -> trash; RESTORE ----------
    sid=await E("DB.vouchers.find(v=>v.no==='INV-00001').id")
    await go(f'voucher/sale/edit/{sid}'); i=pg.locator('.vitems input.r').nth(0); await i.fill('6'); await i.dispatch_event('input')
    await pg.locator('.page [data-submit]').click(); await W(300)
    check('edit recorded in history', await E(f"DB.history.filter(h=>h.rid==='{sid}').length"), 1)
    check('stock A after edit', await E(f"stockOf('{PA}')"), 24)
    check('C1 after edit', await E(f"partyBalance('{C1}')"), 340800+98000)
    await close_popups(); await E(f"delVoucher(DB.vouchers.find(v=>v.id==='{sid}'),()=>route())"); await W(150)
    await pg.click('.modal .danger'); await W(150)
    check('delete blocked without reason', await E("DB.vouchers.some(v=>v.id==='"+sid+"')"), True)
    await pg.fill('.modal textarea','Wrong entry, test'); await pg.fill('.modal input[placeholder=delete]','delete'); await pg.click('.modal .danger'); await W(200)
    check('delete reason kept in trash', await E("DB.trash[0].reason"), 'Wrong entry, test')
    check('deleted to trash', await E(f"DB.trash.some(x=>x.rec.id==='{sid}')"), True); check('stock A after delete', await E(f"stockOf('{PA}')"), 30)
    await go('settings/trash'); await pg.locator('#view tr',has_text='INV-00001').locator('button:has-text("Restore")').click(); await W(120); await pg.click('.modal .danger'); await W(200)
    check('restored', await E(f"DB.vouchers.some(v=>v.id==='{sid}')"), True); check('stock A after restore', await E(f"stockOf('{PA}')"), 24)
    check("activity log records all actions (>=30)", await E("DB.log.length>=30"), True)
    for k in ['log','history','trash','receipt','invoice','pref','data','biz','categories','brands','sizes','units','heads','accounts','outlets','side']:
        await go('settings/'+k);
        if 'Error' in (await pg.locator('#view').inner_text())[:200]: FAIL.append('XX settings tab '+k)

    # ---------- PRINTING ----------
    n0=await E("window.__printed||0")
    await close_popups(); await E("previewVoucher(DB.vouchers.find(v=>v.no==='PUR-00001'))"); await W(150)
    for L in ['en','bn','both']:
        await pg.locator('.mf select').first.select_option(L); await W(80)
        h=await pg.locator('.inv-prev').inner_text()
        if 'undefined' in h or 'NaN' in h: FAIL.append('XX invoice '+L+' has undefined/NaN')
    bnh=await pg.locator('.inv-prev').inner_text() if False else None
    await pg.locator('.mf select').first.select_option('bn'); await W(60)
    t=await pg.locator('.inv-prev').inner_text(); check('purchase invoice in Bangla shows commission', 'কমিশন' in t, True); check('Bangla product name on invoice','বিএসআরএম' in t, True)
    await pg.locator('.mf button:has-text("Print")').click(); await W(100)
    await close_popups(); await E("previewReceipt(voucherReceipt(DB.vouchers.find(v=>v.no==='INV-00002')))"); await W(150)
    t=await pg.locator('.inv-prev').inner_text(); check('walk-in receipt shows name', 'Rahim Mia' in t, True)
    await pg.locator('.mf button:has-text("Print")').click(); await W(100)
    await close_popups(); await E("showSampleInvoice()"); await W(150); await pg.locator('.mf button:has-text("Print")').click(); await W(100)
    check('print called', await E("window.__printed||0")-n0>=3, True); await close_popups()

    # ---------- PERMISSIONS: user1 ----------
    await E("logout()"); await W(200)
    await pg.fill('input[autocomplete=username]','user1'); await pg.fill('input[type=password]','bappy1234'); await pg.keyboard.press('Enter'); await W(2500)
    check('user1 login', await E("ME&&ME.username"), 'user1')
    await go('vouchers/sale'); check('user1 has no edit buttons', await pg.locator('#view button[title=Edit]').count(), 0)
    await go('settings'); check('user1 blocked from settings', 'do not have access' in await pg.locator('#view').inner_text(), True)
    await go(f'voucher/sale/edit/{sid}'); check('user1 cannot open edit', 'do not have access' in await pg.locator('#view').inner_text(), True)
    pop=await voucher('sale',None,[('shah cement pcc',1,570)],paid=570); check('user1 can make sale', await E("DB.vouchers.filter(v=>v.createdBy==='user1').length"), 1)
    await close_popups(); await E("logout()"); await W(200)
    await pg.fill('input[autocomplete=username]','fazlerabbibappy'); await pg.fill('input[type=password]','bappy1234'); await pg.keyboard.press('Enter'); await W(2500)

    # ---------- LIST EXPORT ----------
    await go('vouchers/sale')
    async with pg.expect_download() as dl: await pg.click('#view .toolbar button:has-text("Excel")')
    d=await dl.value; fp='/tmp/list.xlsx'; await d.save_as(fp)
    import openpyxl; ws=openpyxl.load_workbook(fp).worksheets[0]
    check('sales list excel rows (header+3+total)', ws.max_row, 5); check('sales list excel header', ws.cell(1,1).value, 'Date')
    # ---------- EXCEL BACKUP + RESTORE ----------
    await go('settings/data')
    async with pg.expect_download() as dl: await pg.click('#view button:has-text("Excel Backup")')
    d=await dl.value; path='/tmp/backup.xlsx'; await d.save_as(path)
    wb=openpyxl.load_workbook(path); names=wb.sheetnames
    check('excel backup sheets', all(n in names for n in ['Summary','Products','Parties','Sales','Sales Items','Purchases','Payments','Expenses','Loans','Side Transactions','Activity Log','_data']), True)
    check('excel backup _data hidden', wb['_data'].sheet_state, 'hidden')
    check('excel backup products rows', wb['Products'].max_row-1, await E("DB.products.length"))
    # re-save with openpyxl (simulates opening & saving in Excel: compressed + shared strings)
    wb.save('/tmp/backup_resaved.xlsx')
    snapshot=await E("JSON.stringify({v:DB.vouchers.length,p:DB.payments.length,c:partyBalance('%s'),cash:accBalances().a_cash})"%C1)
    for f in ['backup.xlsx','backup_resaved.xlsx']:
        await E("DB.vouchers=[];DB.payments=[];save()")
        await go('settings/data'); await pg.set_input_files('#view input[type=file]','/tmp/'+f); await W(500); await pg.click('.modal .danger'); await W(500)
        check('restore from '+f, await E("JSON.stringify({v:DB.vouchers.length,p:DB.payments.length,c:partyBalance('%s'),cash:accBalances().a_cash})"%C1), snapshot)
    # ---------- DANGER: wrong password blocks, right password backs up then clears ----------
    await go('settings/data'); await pg.click('#view button:has-text("Clear all transactions")'); await W(150)
    await pg.fill('.modal input[type=password]','nope'); await pg.click('.modal button:has-text("Download Excel Backup")'); await W(200)
    check('wrong password keeps data', await E("DB.vouchers.length>0"), True)
    await pg.fill('.modal input[type=password]','bappy1234')
    async with pg.expect_download() as dl: await pg.click('.modal button:has-text("Download Excel Backup")')
    d=await dl.value; check('backup forced before clear', d.suggested_filename.endswith('.xlsx'), True); await W(900)
    await pg.click('.modal .danger'); await W(400)
    check('transactions cleared', await E("DB.vouchers.length+DB.payments.length+DB.expenses.length"), 0)
    check('products kept', await E("DB.products.length>400"), True)
    # restore so later checks have data
    await go('settings/data'); await pg.set_input_files('#view input[type=file]','/tmp/backup.xlsx'); await W(500); await pg.click('.modal .danger'); await W(500)
    check('restored after clear', await E("DB.vouchers.length>0"), True)
    # ---------- BANGLA + DARK + every page ----------
    await E("DB.settings.lang='bn';DB.settings.theme='dark';save();renderApp()"); await W(300)
    routes=['dashboard','voucher/sale','voucher/purchase','vouchers/sale','vouchers/purchase','vouchers/ret','commission','payments','accounts','expenses','loans','products','stock','opening-stock','adjust','parties/customer','parties/supplier','opening-bal','staff','salary','side/sb_stock','reports','users','settings']
    for r in routes:
        await go(r); txt=(await pg.locator('#view').inner_text())[:300]
        if 'Error' in txt or 'undefined' in txt: FAIL.append('XX page bn '+r+': '+txt[:80])
    await E("DB.settings.lang='en';DB.settings.theme='light';save();renderApp()")
    # ---------- FACTORY RESET ----------
    await go('settings/data'); await pg.click('#view button:has-text("Factory reset")'); await W(150); await pg.fill('.modal input[type=password]','bappy1234')
    async with pg.expect_download() as dl: await pg.click('.modal button:has-text("Download Excel Backup")')
    d=await dl.value; await d.save_as('/tmp/before_reset.xlsx'); await W(900); await pg.click('.modal .danger'); await W(600)
    check('factory reset -> logged out', await E("!!ME"), False); check('factory reset -> no vouchers', await E("DB.vouchers.length"), 0); check('factory reset -> no products', await E("DB.products.length"), 0)
    check('factory reset -> admin works', await E("DB.users[0].pw===pwHash('fazlerabbibappy','bappy1234')"), True)
    # ---------- MOBILE ----------
    m=await ctx.new_page(); await m.set_viewport_size({'width':390,'height':844}); m.on('pageerror',lambda e:errs.append('M '+str(e)))
    await m.goto(URL); await m.wait_for_timeout(400)
    for r in routes:
        await m.evaluate(f"go('{r}')"); await m.wait_for_timeout(120)
        ow=await m.evaluate("document.documentElement.scrollWidth")
        if ow>400: FAIL.append(f'XX mobile horizontal overflow on {r}: {ow}px')
    print('\n'.join(PASS)); print('\n'.join(FAIL) if FAIL else 'NO FAILURES'); print('ERRORS',errs)
    print(f'TOTAL: {len(PASS)} passed, {len(FAIL)} failed')
    await b.close()
asyncio.run(main())
