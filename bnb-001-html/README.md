# 彈水阿給 BnB_001 HTML 重製

網頁直接玩：https://game76420.github.io/bnb-001-html/

目前版本：第七十三輪 fixed73（十字鍵轉角容許度增加）。
Ledger 51 項全 PASS，205 張地圖。

下載完整版 `bnb_all_in_one_rerun_round73.zip`，解壓後雙擊 `index.html` 即可玩（勿在壓縮檔內直接點開）。
SHA-256：`7d18babf813c24e31847ec534c6af89ccc0b72980c016072c87ea05192db916d`

本輪：使用者回報十字鍵不好控制，增加轉角容許度——玩家碰撞半徑 14→12px（轉彎偏離容忍 ±6→±8px）、轉角輔助範圍 32→40px 且觸發窗/鎖定延長、十字鍵換軸遲滯 1.25→1.05 倍斜滑約 46 度即換向；站著撞牆不自動側移保留，AI 不動。明細見 `ROUND73_REPORT.md`。
