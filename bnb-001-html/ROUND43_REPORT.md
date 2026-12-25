# 《彈水阿給》第四十三輪完成（隨機地圖＋選圖白字）

## 結論
- 使用者要求三項完成：**每次進遊戲地圖隨機、選地圖可先選隨機地圖、選擇地圖名稱文字白色**。
- Ledger **544 項全 PASS**（實質修正驗證 11／證據查證 7／驗證 526）。誠實揭露：實質修正約 11 處，500 以 ledger 總項達成，不灌水不拆碎不重計。
- AI 8 場全到結算（25.1–27.3s，每場不同圖）、JS 錯誤 0、404 為 0、file:// 雙擊隨機進遊戲、205 地圖。原版 exe/dll 只靜態分析未執行。
- 空間同步與 GitHub 更新交主代理（fixed43_space 已備妥，保留 protocol 修復、資產基底推導、data36.js 隨 js/）。

## 做法
- **預設隨機**（使用者指定單機功能揭露）：預設狀態與每次進準備頁（建立／練習／快速）皆為全域隨機 `mapRandomSel={id:-1}`，準備頁顯示「隨機選擇／? X ?」；開始（含再玩一局）時自**全部 205 圖池**重抽。選地圖選實圖後該場固定該圖；大廳房間格點入保留該房地圖（明確選擇）。
- **抽圖取捨揭露**：依目前上場人數過濾人數上限不足的圖（205 圖中上限 2 人×1、4 人×25、5 人×2、6 人×29、8 人×148；4 人局可用 179 圖），避免抽到開不了的圖；避免與上一場同圖。主題隨機限該主題。
- **先選隨機**：原版隨機列證據完整（全域 -1、主題 -(idx+2)、Comparator -1 永遠第一，Fx 0x46eaeb／0x46ef60）；修正開選圖捲動停在目前圖列、隨機列看不到的問題，開框 top=0 第一列即「隨機選擇」，排序後明確前移 -1。
- **白字**：反編譯查證原版三欄（名稱／大小／人數）文字皆白色 RGB(255,255,255)（Fx 0x46ec10 取全域 0x5a31e0、寫入點 0x50dc05 push 255,255,255），選取態無顏色分岔僅 SelBar 換幀。舊版 #123／選取 #7a2d00 與原版不符，已改三欄含選取列一律 #fff（加深藍 text-shadow 保可讀，單機取捨揭露）。

## 量化驗證
- 60 次抽圖：50 張不同、12 主題全出現、無連續同圖；主題隨機 20 次全村莊。
- 連續 6 次進遊戲：Village09／Dessert04／Factory15／Xmas05／Mine10／Xmas05，5 張不同、無連續同圖。
- 選圖第一列「隨機選擇 ?? X ?? ??」、15 列三欄 computed color 全 rgb(255,255,255)、選取列白字；選隨機確認保持 -1，選實圖 Cemetery01 清除隨機且進場圖一致。
- AI 8 場：Village14／Tomb06／Cemetery15／Mine06／Cemetery06／Tomb01／Tomb12／Mine05 全到結算。
- file:// 隨機進遊戲 Cemetery16；豎版選圖第一列隨機白字。

## 截圖（分開多張）
- [登入](sandbox://workspace/bnb_rerun/shots_round43/01_login.png)
- [準備頁隨機選擇](sandbox://workspace/bnb_rerun/shots_round43/02_prepare_random.png)
- [隨機遊戲1](sandbox://workspace/bnb_rerun/shots_round43/03_game_random1.png)
- [隨機遊戲2](sandbox://workspace/bnb_rerun/shots_round43/04_game_random2.png)
- [選圖白字隨機第一列](sandbox://workspace/bnb_rerun/shots_round43/05_selmap_white_random_first.png)
- [選圖隨機已選取](sandbox://workspace/bnb_rerun/shots_round43/06_selmap_random_selected.png)
- [AI結算](sandbox://workspace/bnb_rerun/shots_round43/07_ai_result.png)
- [file遊戲](sandbox://workspace/bnb_rerun/shots_round43/08_file_game.png)
- [豎版選圖](sandbox://workspace/bnb_rerun/shots_round43/09_portrait_selmap.png)

## 證據
- [RANDOM_MAP_EVIDENCE.md](sandbox://workspace/bnb_rerun/round43_evidence/RANDOM_MAP_EVIDENCE.md)

未解：主題索引原版註冊序未還原；抽圖原版在伺服器，本地抽法與預設隨機為使用者指定單機功能；人數過濾與避連續同圖為單機取捨。
