# 彈水阿給 BnB_001 HTML 重製

網頁直接玩：https://game76420.github.io/bnb-001-html/

目前版本：第七十四輪 fixed74（電腦版空白鍵丟水球修正＋等級保留）。
Ledger 66 項全 PASS，205 張地圖。

下載完整版 `bnb_all_in_one_rerun_round74.zip`，解壓後雙擊 `index.html` 即可玩（勿在壓縮檔內直接點開）。
SHA-256：`995bcf6920841e354def084616e05a83b6522178dc07193cad161604eeb74ed3`

本輪：客人反映電腦版按空白鍵丟不出水球、等級重開網頁沒保留，兩問題皆屬實已修——動作鍵（Space/E/Q/R/F）加佇列，極短按不再被 keyup 吃掉，另修殘留焦點與聊天 Enter/Esc 誤觸；等級改擊殺當下與勝/敗/平手/逾時結算一律存 localStorage（同瀏覽器同來源保留，無伺服器帳號不能跨裝置）。明細見 `ROUND74_REPORT.md`。
