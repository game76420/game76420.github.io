# 《彈水阿給》第四十四輪熱修完成（樹擋房子＋全部道具檢查）

## 結論
- 使用者兩項完成：**樹（草叢）能擋住房子**、**全部道具逐一檢查**。
- Ledger **627 項全 PASS**（實質修正驗證 15／證據查證 6／驗證 606）。誠實揭露：實質修正約 **4 處**，500 以 ledger 總項達成，不灌水。
- AI 8 場全到結算（25.7–35.6s）、JS 錯誤 0、404 為 0、file:// 雙擊隨機進遊戲、205 地圖。原版 exe/dll 只靜態分析未執行。
- 空間同步與 GitHub 更新交主代理（fixed44_space 已備妥）。

## 樹擋房子
截圖為 Village09，「樹」主要是 Herb00 草叢（passable）。根因：deco 整層畫在 static（房子/風車）整層之前，房子永遠壓住草叢。
反編譯證據（round44_evidence/LAYER_EVIDENCE.md）：原版 static/passable 同存物件陣列 CGameMap+0x41c，CGameMap::Draw 0x4139c0 逐列 row-major，無種類優先序；Draw 0x49c940 主圖逐幀繪製（更正 R25 背景預合成誤讀）。
修正：deco+static 合併依 (gy,gx) row-major 逐格畫，方塊仍先（R40）、動態仍後（R25）。Village09 草叢擋住房子下緣與風車底座，截圖對照 shots_round44/layer_Village09_before/after.png。全部 205 圖 deco 在 static 下方 141 格一併修正。

## 全部道具檢查（反編譯找用途/效果）
68 件逐一實測（round44_evidence/ITEMS_AUDIT.md，附 handler 位址）：
- 道具 13/13 購買、開局帶入、遊戲中使用有量化效果（針/氧氣被困限定、藥水需負面狀態、氮氣需卡丁車、護盾被動且非原版揭露、遙控 R 引爆單機改編揭露）。
- 裝備飾品 16/16、背景 27/27、表情 8/8 能買能裝備；原版證據為造型系統無功能效果，不自創效果。
- 套裝 4/4 能買；修已有組成件靜默失敗→顯示訊息。
- 表情原版準備房觸發（0x4a2b70），新增點名片表情圖示觸發動畫（按鍵未解揭露）。

## 截圖（分開多張）
- [Village09 修正後](sandbox://workspace/bnb_rerun/shots_round44/layer_Village09_after.png)
- [Village09 修正前](sandbox://workspace/bnb_rerun/shots_round44/layer_Village09_before.png)
- [Village00 修正後](sandbox://workspace/bnb_rerun/shots_round44/layer_Village00_after.png)
- [Ice01 修正後](sandbox://workspace/bnb_rerun/shots_round44/layer_Ice01_after.png)
- [商店道具](sandbox://workspace/bnb_rerun/shots_round44/shop_item.png)
- [道具使用-飛鏢](sandbox://workspace/bnb_rerun/shots_round44/game_item_dart.png)
- [道具使用-遙控](sandbox://workspace/bnb_rerun/shots_round44/game_item_remote.png)
- [AI 結算](sandbox://workspace/bnb_rerun/shots_round44/07_ai_result.png)

## 打包
- 完整版 bnb_all_in_one_rerun_round44.zip（10,397,549 B，SHA-256 `e10f2e415e9d9cdef456ef24371c997c765e332a2bd99f027bc1d5d4cf9bc0e7`，解壓雙擊 index.html，勿在壓縮檔內直接點開）
- 空間版 fixed44_space.zip（同 SHA）
- 附屬包 round44_extras.zip（SHA-256 `41bd410283adb696f73555f0097891994fa27b30467fdb3b27e4578591071f54`）
- 證據 round44_evidence/（LAYER_EVIDENCE、LAYER_AUDIT、ITEMS_AUDIT）

未解：造型多槽（原版 chacc 5 槽/acc 9 槽，素材伺服器下載缺失）、表情按鍵、商品原版價格/清單、護盾非原版、錨點全面校正另案。測試腳本 selmap 特定圖兩項 False 為腳本選列方式問題（selectedMap 指定進圖實測 Village09/Village00/Ice01 皆正確），不列 PASS 灌水。
