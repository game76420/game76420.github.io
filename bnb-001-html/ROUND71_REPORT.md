# 《彈水阿給》第七十一輪（fixed71，基準 fixed70）

客人回報：「我礦山地圖吃電鑽沒顯示在道具欄」。結論：**回報屬實，已修**。
清單 73/73 PASS（實質修正 10／證據查證 7／驗證 15／迴歸 41，誠實分計）。
原版 exe/dll 只靜態分析未執行；空間同步與 GitHub 交主代理。

## 根因與證據（round71_evidence/DRILL71_EVIDENCE.md、DRILL71_AUDIT.md）

- 原版【證實】：拾取函式 `0x42dd10` 讀 ItemAttr v1（數量），>0 即呼叫
  `0x48de20` 登記 Gauge 道具欄單槽，無 class 白名單；Drill/Spring
  v1=3，顯示 x03（數量兩位 `0x48ba6f`）。優先序是**最後拾取覆寫**，
  不是固定排序。鑽頭/彈簧以道具鍵使用（`0x48c830` class 26/27）。
  能力/坐騎/金錢 v1=0 不進道具欄。
- fixed70 根源：道具欄只顯示 `currentUsable()` 固定優先序清單，
  清單不含 spring/drill（走 F 鍵 useTool），Mine05/Mine19 吃鑽頭
  drill=3 但道具欄空白（已重現，before 截圖）；62 型別全面稽核
  永不顯示 9 種含 drill/spring。

## 修正（僅 js/engine.js + index 版號 + README）

1. 最後拾取覆寫：數量型道具拾取登記 `gauge71`，道具欄優先顯示
   最後拾取者（含鑽頭/彈簧 x03）；吃香蕉改顯示香蕉、再吃鑽頭改回。
2. 商店帶入鑽頭/彈簧無拾取登記時 fallback 顯示。
3. 道具欄顯示鑽頭/彈簧時 E 鍵同 F 鍵 useTool，面對空地不白扣。
4. 數量格式 xNN 兩位（x03）。

揭露（單機改編，與原版差異）：持有數量累加顯示（原版 Gauge 數量
覆寫 v1，再吃同種重設 3）；被困針/氧氣安全優先於最後拾取；
E/F 雙鍵分工保留；商店庫存選定層（mode 2）未完整還原，僅
fallback。blind/waterproof 原版應進欄但現行不可拾取，未在本輪改。

## 驗證

- verify71 55/55 PASS：Mine05/Mine19 吃鑽頭顯示 Item/Drill x03、
  最後拾取覆寫雙向、spring x03、商店 fallback、E 鑽箱 3→2、
  F 鑽箱 2→1、威力不佔欄、205/205 地圖、JS 錯誤 0、404 為 0、
  橫版 844 水球同高 diff=0.0px、豎版 390 滿寬八人同排暫停最底、
  十字鍵橫豎迴歸、預設 1VS3 不回退。首跑 x3 格式 FAIL 已修 x03
  重跑全 PASS（log 保留 extras）。
- AI 預設 1VS3 隨機 8 場全到結算（Factory06/13、Mine06/18、
  Ice12、Patrit12、Village14、Kart12），開局 12 秒存活未被困
  24/24，自陷 0、自殺 0（玩家無敵＋20 秒後加速夾具揭露）。
- file:// 解壓雙擊桌機到結算＋豎版暫停中間最底，JS 錯誤 0。
- 保留：十字鍵、公墓04漸進遮擋、轉彎修順、出生分配、預設
  1VS3PC、橫版水球同高。js/ai.js 未改。
- 未測：真機/FB 礦山同位置待客人驗證，不得宣稱已確認。

## 打包

完整版 bnb_all_in_one_rerun_round71.zip（解壓雙擊 index.html，
勿在壓縮檔內點開）、空間版 fixed71_space.zip 同內容、
附屬包 round71_extras.zip（報告/清單/截圖/證據/腳本/log）。
SHA-256 見交付訊息與 README 同步紀錄。
