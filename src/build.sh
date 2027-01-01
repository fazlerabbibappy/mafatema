#!/bin/sh
# Builds the single-file app from the source parts. Run from the repository root: sh src/build.sh
cd "$(dirname "$0")"
V=$(date +%s)
{ cat 1_head.html; echo "const APP_VER=$V;"; cat 0_bn.js 2_core.js 3_engine.js 4_pages.js 5_more.js 10_funds.js 7_catalog.js 11_logos.js 12_stockbiz.js 13_lots.js 8_excel.js 14_decisions.js 15_statement.js 16_backup.js 17_labour.js 9_cloud.js 6_reports.js; echo '</script>'; echo '</body></html>'; } > ../MA-FATEMA-DMS.html
cp ../MA-FATEMA-DMS.html ../index.html
echo "{\"v\":$V}" > ../version.json
echo "Built MA-FATEMA-DMS.html"
