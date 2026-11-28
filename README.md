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

## Cloud sync (Supabase)
- **Settings → Cloud Sync**: create or sign in to ONE cloud account for the shop, then sign in with it on every computer and phone.
- Every change is saved locally first and uploaded within seconds. The software keeps working offline and uploads later. Changes made on two computers at once are merged record by record: the newest edit wins and deletions are respected.
- A daily cloud backup is kept for the last 60 days and can be restored from the same page.
- Database: Supabase project `ma-fatema`. The schema is in `supabase/migrations/`, and Row Level Security means each cloud account can only read and write its own data.

## For developers
- `src/` contains the source parts. Rebuild the single file with `sh src/build.sh`.
- `tests/full_test.py` is an end-to-end browser test (Playwright + Chrome) covering 84 checks.
- `tests/cloud_test.py` tests multi-device sync against a mocked Supabase API (32 checks).

© M/S MA-FATEMA ENTERPRISE. Software by FRB.
