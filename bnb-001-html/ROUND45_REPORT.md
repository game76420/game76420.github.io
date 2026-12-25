# 《彈水阿給》第四十五輪完成（全部地圖邊界查證）

## 結論
- 使用者要求完成：**全部 205 地圖邊界與可走/不可走格查證，不會走上不能走的地方**。
- Ledger **661 項全 PASS**（實質修正驗證 8／證據查證 12／驗證 641）。誠實揭露：實質修正約 **5 處**，500 以 ledger 總項達成，不灌水。
- AI 8 場全到結算（20.0–29.9s，隨機圖）、JS 錯誤 0、404 為 0、file:// 雙擊隨機進遊戲、205 地圖。原版 exe/dll 只靜態分析未執行。
- 空間同步與 GitHub 更新交主代理（fixed45_space 已備妥，保留 protocol 修復、資產基底推導、data36.js 隨 js/）。

## 量化驗證
- 205 圖、39,923 格（15×13 共 204 張、13×11 Village00）；kind0/1/2 = 12,065 / 9,967 / 17,891。
- 逐圖程式化模擬：每個可走格（12,065 格）四方向移動、共 488,348 步，人物中心進入不可走格或出界 **0 次**。
- 地圖資料三重比對零差異：data36 內嵌 = extracted = 證據包 JSON = 原版 .bin 逐格 floor/object＋出生點＋掉落表＋header。
- 邊界：201 圖邊界有可走格共 4,343 格，engine `gridAt` 界外回傳 1 封閉判定，不出界（瀏覽器實測貼邊 clamp x=16.7）。
- 出生點：僅 Village00 idx4/5 在不可走格，engine 過濾後可用 4 點與 mapMax=4 吻合；其餘 204 圖全在可走格。
- 瀏覽器實測四方向碰撞穿入量 -0.7px、幽靈穿牆 -0.2px、踢球觸發 slide。

## 反編譯證據（round45_evidence/BOUNDARY_EVIDENCE.md）
- CGameMap 建構子 0x416450、邊界像素貼邊 0x486520、格界內 0x412ea0。
- 可走判定 0x413160：無 PassBox 查地面硬阻擋|固定層阻擋＋水球；有 PassBox 可穿箱不可穿牆。
- Passable type3 不登記阻擋、方向旗標單向門（0x49dd70/0x49ddd0/0x49de70）；本版單層 kind 無方向旗標，揭露。
- 箱子摧毀 0x49cce0 兩段可走（Broken 動畫後才開放）；本版 explode 即開放，提前開放揭露未改。

## 發現並修正（引擎稽核 ENGINE_COLLISION_AUDIT.md）
1. 踢球正常接近永遠觸發不了：R42 半徑改 16、門檻仍 14。改 18（半徑+2px 接觸容差），實測 slide 觸發。
2. 死亡幽靈觀戰移動不查碰撞可穿牆：改 ghostMove 子步進＋blockedAt。
3. Pin 停滑動球可滑入人物中心格：補人物中心檢查。
4. 輸送帶單步判定大 dt 可隧穿：改 ≤2px 子步進。
5. AI NaN 座標瞬移 (0,0) 實體格：改回出生格（makeEntity 記錄 spawnGx/spawnGy）。

## 截圖（分開多張）
- [登入](sandbox://workspace/bnb_rerun/shots_round45/01_login.png)
- [碰撞貼牆](sandbox://workspace/bnb_rerun/shots_round45/02_collision.png)
- [踢球](sandbox://workspace/bnb_rerun/shots_round45/03_kick.png)
- [AI 結算](sandbox://workspace/bnb_rerun/shots_round45/04_ai_result.png)
- [file:// 遊戲](sandbox://workspace/bnb_rerun/shots_round45/05_file_game.png)
- [豎版登入](sandbox://workspace/bnb_rerun/shots_round45/06_portrait_login.png)

## 打包
- 完整版 bnb_all_in_one_rerun_round45.zip（10,397,729 B，SHA-256 `ed305a3bdad6f71c1f71c6b7fab8016c0efb16baf157497908d954d5a8a06978`，解壓雙擊 index.html，勿在壓縮檔內直接點開）
- 空間版 fixed45_space.zip（同 SHA）
- 附屬包 round45_extras.zip（SHA-256 `c3b40d48e39747ec6de164b948e346041c10e00c7c1e04c6ce7676bc99a51f5e`）
- 證據 round45_evidence/（BOUNDARY_EVIDENCE、MAP_AUDIT、map_audit.json、ENGINE_COLLISION_AUDIT、test_results.json、tools_round45.py、audit_maps.py）

未解：Passable 方向旗標/PassBox/輸送帶原版位移換算、箱子兩段開放延遲 tick、18 圖固定道具放置段 187 筆未承載、分類異常 3 格（Ice00/Ice08 原版資料不一致）、彈簧越箱（原版跳躍語意未證實不改）、水柱命中半徑 13 與碰撞 16 不一致（R42 取捨揭露）。
