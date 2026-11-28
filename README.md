# M/S MA-FATEMA ENTERPRISE — Distribution Management System

<img src="logo.svg" width="110" align="right" alt="logo">

Business software for **M/S MA-FATEMA ENTERPRISE** (মেসার্স মা-ফাতেমা এন্টারপ্রাইজ), dealer of rod, cement and all kinds of construction materials.
**Proprietor:** Abdul Gani (Shahin) · **Software by:** FRB

## How to use
1. Download **`MA-FATEMA-DMS.html`** and open it in Google Chrome or Microsoft Edge. It works offline.
2. Sign in with the administrator account, then change the password from **Users & Access → Change My Password**.
3. Data is stored in that browser on that computer. Take an **Excel backup** every day from **Settings → Backup & Data**. The same file can restore everything.

## Features
- Sales, purchase, sales return and purchase return invoices in English, বাংলা or both, with an editable design and a PAID seal
- Money receipts and payment vouchers, with an editable design
- About 400 standard products: BSRM, AKS, KSRM, GPH, SSRM, RSRM and other rods; MS angle, flat, square, round, channel and sheet; CI and colour sheets; 22 cement brands; sand, stone and brick
- Opening stock, opening balances, stock adjustment, product stock history
- Customers and suppliers with ledgers, collections, payments and discounts
- Purchase commission, adjusted now or settled later
- Expenses with heads (negative amount = earning), staff salary sheet
- Cash and bank accounts (Main Outlet, Al-Arafah Islami Bank), transfers, capital and withdrawals
- Loans taken and given, with installments and profit
- Side businesses (Stock Business, renameable) with items, opening inventory, buys, sells, fund tracking and profit
- 44 reports for any date range, each with print, Excel (.xlsx), Google Sheets and CSV export
- Dashboard with the Quran verse of the day
- Users with per-section access, activity log, edit history, deleted data with restore
- Full Bangla interface, Sutonny (SutonnyOMJ) font, light and dark themes, mobile layout
- Clearing data or a factory reset needs the password and takes an automatic Excel backup first
- Enter key moves to the next field, and every selection box is type-to-search

## Live server (Supabase), like the A.HAKIM project
- **Sign in with your software username and password.** Logins are checked by the Supabase server (project `ma-fatema`). There is no separate cloud account.
- Every record (invoice, payment, product, party…) is stored as its own row in `app_docs`. Each change is saved to the server straight away, and other screens update by themselves within a few seconds. Nothing has to be synced by hand, and no sync messages are shown.
- Each computer keeps a copy, so the software works offline and uploads later. A computer you've used before can also sign in offline.
- Users and permissions are managed on the server. Accounts lock for 5 minutes after 8 wrong passwords. Deleting needs Full access, and the audit log can never be deleted.
- The server takes a full backup every night at 2 AM and keeps the last 60. There is no server or backup screen in the app; restoring is done from Supabase.
- The database schema is in `supabase/migrations/`. The tables are locked, and all access goes through checked RPC functions that need a session token.

## For developers
- `src/` contains the source parts. Rebuild the single file with `sh src/build.sh`.
- `tests/full_test.py` is an end-to-end browser test (Playwright + Chrome) covering 84 checks.
- `tests/server_test.py` tests the server login and multi-device sync against a mock of the Supabase functions (41+ checks).

© M/S MA-FATEMA ENTERPRISE. Software by FRB.
