# 《彈水阿給》第四十七輪完成（豎版選地圖下方大選單）

## 結論
- 使用者要求完成：**豎版選擇地圖下方更好選的選單**。開選圖後畫面
  下方出現大列高（58px）可捲動清單，218 列全可選（205 圖＋12
  主題隨機＋全域隨機），隨機選擇永遠第一列、地圖名稱白字、附
  主題/大小/人數與主題圖示，點列選取（黃框＋✓）、確定/取消
  62px 大按鈕固定底部，排序名稱/大小/人數同原版。與上方原版
  DlgSelMap 共用 selMapState 雙向同步，原版視窗保留不刪。
  桌機與橫版版面/操作不變（桌機實測無下方選單干擾）。
  此為使用者指定手機功能，揭露為單機/手機擴充。
- 追加要求「至少 100 個反編譯證據修正」**未達**：四路稽核
  （UI/玩法/AI/商店音訊，PE .data 表逐值解析、ObjectTable
  681 鍵比對、manifest 幀存在性、資料表欄位、音效/語言表）
  查得真實差異 9 項，連同選單功能 16 項，實質修正共 **25 項**。
  前四十六輪已逐輪稽核，本輪多數對照查無差異（列驗證），
  依原則不灌水、不重計前輪。明細 round47_evidence/FIXES47.md。
- Ledger **550 項全 PASS**（實質修正 25／驗證 525），誠實分開揭露。
- AI 8 場全到結算（35.8–53.9s，隨機圖 Kart14/Cemetery14/
  Village15/Cemetery06/Patrit05/Ocean16/Cemetery04/Kart12）、
  JS 錯誤 0、404 為 0、205 地圖齊全。原版 exe/dll 只靜態分析未執行。
- file://：打包 zip 解壓到新資料夾（/tmp/bnb47_extract）雙擊
  等價測試，豎版選單 218 列、選隨機確認、進遊戲 Patrit09，
  JS 錯誤 0。勿在壓縮檔內直接點開，請先完整解壓。
- 空間同步與 GitHub 更新交主代理（fixed47_space 已備妥，與
  fixed47 逐檔一致，保留 protocol 修復、資產基底推導、
  data36.js 隨 js/，版號 fixed47）。

## 豎版實走（390x844，headless Chromium）
登入空白直接進→頻道→大廳→開房間（房名空白）→準備→下方大按鈕
「選擇地圖」→下方選單捲動→真實 tap 村莊01（上方原版視窗同步
選取）→取消不改原隨機→重開選隨機確認→排序大小（隨機仍第一）
→選村莊01確認回準備頁→準備完成→開始→遊戲（地圖固定 Village01）
→加速到結算。全程 JS 錯誤 0、404 為 0。

## 稽核修正摘要（9 項，證據見 FIXES47.md）
- UI 6：停用幀 002 三處（CA 0x417d20）、BtNewUserCancel 移除
  has004（無 frame_004）、選項/練習說明移除對話框背景圖示。
- 玩法 1：AnimPlayer delay 單位註解 30ms tick（Fx 0x447530）。
- AI 1：動作碼 0左1上2右3下（EVIDENCE15，R46 方向序改版漏改）。
- 音訊 1：Flash 死接線移除（無播放點證據）。
- 查無差異（驗證）：.data 座標/HLS 表逐值吻合、ObjectTable
  681 鍵零差異、動畫幀 8,378 僅 FireBlind 缺、index/商店/道具
  圖示全存在、MAP_META 對 205 header 零差異、音效/語言表齊全。

## 截圖（分開，shots_round47/）
- 01_login_portrait.png 豎版登入
- 02_portrait_selmap_menu.png 豎版選圖下方選單
- 03_portrait_selmap_selected.png 豎版點選實圖同步
- 04_portrait_prepare_realmap.png 豎版選實圖後準備頁
- 05_portrait_game.png 豎版遊戲
- 06_portrait_result.png 豎版結算
- 07_login_desktop.png 桌機登入
- 08_desktop_selmap.png 桌機選圖（無下方選單）
- 09_ai_result.png AI 結算
- 10_file_game.png file:// 遊戲
- 11_zip_extract_file_game.png zip 解壓 file:// 遊戲

## 打包
- 完整版 bnb_all_in_one_rerun_round47.zip（10,035,136 B，
  SHA-256 `0283dc62bd90b4cc98831d9360a4479aa4a131c66d63484cc1485b46797d2055`，
  解壓雙擊 index.html 即玩，含 js/data36.js，勿在壓縮檔內直接點開）
- 空間版 fixed47_space/ 與 fixed47_space.zip（同大小同 SHA，
  與 fixed47 逐檔一致）
- 附屬包 round47_extras.zip（報告/ledger/證據/截圖，SHA 見交付訊息）

## 未解
100 項證據修正未達（見結論，誠實揭露）；Passable 方向旗標、
PassBox、18 圖固定道具 187 筆、FireBlind 652 幀缺素材（補包
另案）、碰撞 40px 完整模型、引信/被困伺服器值、商店價格
伺服器資料、護盾非原版、造型多槽、表情按鍵、RallyPoint 功能、
Carol/Kartfast 觸發。真實手機手感未測（headless 豎版實走代）。
