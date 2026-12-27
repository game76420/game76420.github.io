# 彈水阿給 BnB_001 HTML 重製

網頁直接玩：https://game76420.github.io/bnb-001-html/

目前版本：第七十輪 fixed70（出生點依隊伍分配：異隊分開、同隊相鄰）。
Ledger 101 項全 PASS，205 張地圖。

下載完整版 `bnb_all_in_one_rerun_round70.zip`，解壓後雙擊 `index.html` 即可玩（勿在壓縮檔內直接點開）。
SHA-256：`e39d82fe54dab80748f4cc5adab8005c08fb08dae4dca2cd6f1dc53af18b7ddc`

本輪：反編譯查證開局出生索引原版由伺服器封包（opcode 0x74）逐座位下發、客戶端不依隊伍配對，單機版扮演伺服器重排既有出生格索引（不新增/移動出生格）：最大化異隊最小距離、同隊相鄰；1VS3 異隊最小距平均 8.23→14.57 格。明細見 `ROUND70_REPORT.md`。
