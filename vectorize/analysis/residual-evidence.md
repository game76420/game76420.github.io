# 核心殘餘證據深挖（彙總）

原則：有絕對證據才做，不做功能擬合。來源：engine_project.dll.c 偽C定義 +
engine_project.dll 本體反組譯交叉驗證（常數 .rdata 讀值、呼叫圖、欄位偏移）。
詳細逐行證據見三份子報告：
- residual-gm-air.md（項目 1、2）
- residual-seg-palette.md（項目 3、4、6）
- residual-optimizer-classifier.md（項目 5、7）

## 逐項結論

### 1. GenerativeModel crumb 光柵化簿記【確定為主】
Crumb 40B 結構/旗標、DDA 網格穿越（起點必投、t_x/t_y 取小、一般穿越兩側各一顆、
角點四顆、終點僅格線投、越界丟棄）、s 像素周長參數四邊公式、closePixel
checkInsert/checkClose、coverage 鞋帶絕對座標 float 無 clamp、條目上限 10、
island 修正全流程均還原。更正：負 coverage 且 region 節點數≥5 直接判壞像素排除；
修正後仍負或總和偏離 1>0.001 也排除（SSE 貢獻 0）。疑似原版 off-by-one
（無 parent 片段 coverage 扣減寫入槽位 count）反組譯坐實，復刻須明示照抄或修正。

### 2. air target / anti-inversion【確定】
region 首欄位 = 原始 segment 像素數（buildRegions 寫入、addPixel++/swap--/merge+=
三方坐實）；air 僅像素數≤7、coef=prior_strength×5、目標=像素數；梯度無多乘，
與能量自洽（更正舊報告）。anti-inversion prior 為附加非取代：旗標 0x10 node
額外加 1.5×Quadratic 後照常加 Angular/Quadratic。0.7 只用於 measurement_type=2
位移死區（preset 無使用），與 anti-inversion 無關。flagInversionNodesForRegion
全還原（baseSignOffset、相交符號、>20 重算、呼叫時機）。

### 3. QuadTree preSegmentation【確定】
初始 segment = 16×16 block 遞迴四分至子塊 RGBA 母體變異數總和 ≤ lambda_pre
（嚴格大於才切、alpha 計入、double 精度）的裁切方形 leaf，id 從 W×H 起，
再以同 label 連通元件 renumber；相鄰同色 leaf 不合併。overSegmentation 全序已列，
diagonal 在 mode 0 迴圈之後（更正舊分析）；僅 diagonal flag 呼叫端對應為推定。

### 4. PaletteFinder 初始中心 / findOptimalNumColors【確定】
histogram 16/8 bins、peak 門檻權重≥2.0、26-連通實為 4D 3^4 鄰域（至多80鄰居）、
plateau 不淘汰、peak 色=bin 中心、排序權重降冪+同權顏色字典序降冪。
initializeK 取前 k peaks 為中心，不足時 PRNG（mod 9973、乘數2003、初值1、
無 reseeding、狀態跨 k 延續）隨機填 alpha=1（更正舊分析「非隨機」）。
候選 k=2..12，score=log10(T+1)+(k-2)·cost_per_color；最終由硬編碼決策樹
classifyPaletteMode 決定（輸出 "2".."9"/"13"，永不直接 10/11/12），
不是懲罰分數 argmin（更正舊分析）。62 特徵映射逐項核對。

### 5. Optimizer blind/seeing type=5 / CG 參數【確定】
doBlindLineSearch：counter mod (blind+seeing)；seeing 走 quadratic 並以 blend=0.5
指數平均更新 learned_step；blind 步=0.8×learned（先夾 max_step 再乘 0.8，
位移上限 0.24），f 變差還原+counter 歸零+同輪改 quadratic。preset 節奏
2 校準+50 盲走，logo_aa 三 phase 全用 type=5。CG 停止：max_iter 硬上限、
knockOut 連續 knock_out+1 輪不夠好且 iter>min_iter、夠好定義、restart 含
iter=0、eps 只影響 seeing 步。更正舊報告三處。

### 6. SubPixel ref 索引【確定】
computeInteriorCost 的 ref 是 segment id 非 palette 索引（反組譯 ABI 確認）；
refSegId→ref segment→palette index≥0 用 palette 色否則 colorF；
公式=逐通道 clamp 內部 SSE + n·||refColor-mean||²。mergeMetric 方向、
clusterColors 以大 segment 為 ref、snap 寫回均坐實。

### 7. 分類器決策規則【確定】
執行期是兩棵硬編碼決策樹，訓練碼（correlateBases/extractStripes）無呼叫者、
不需基底資料。type 樹全閾值/順序轉錄（輸出 logo 2 / logo_aa 0,1,2 / photo 1，
含副檔名節點）；palette 樹輸出 "2".."9"/"13"。特徵 f[0..19]、g[0..61] 映射
逐項核對，含「最近峰距離峰色未除 255」疑似原版 bug 須照抄。
isStrongEdge 門檻：亮度 0.11/0.59/0.30、中心差分五者最大且 >0.1。

## 殘餘推定/查不到（不擬合，原因已註明）
- region+72 parent 寫入者、OnUnitCircle 第二點身分、node+28/region+16 名稱、
  basket 大小來源、measurement_type=2 啟用路徑
- diagonal flag 呼叫端對應、mode "13" 下游語意
- type/palette enum 數值映射（全域 map 靜態初始化，以字串輸出復刻即可）、
  palette mode 字串下游語意、SignalImage 鄰居集合、g51 語意
- 決策樹閾值訓練理由、peak 空陣列 f37 疑似 UB、log 正規化 NaN 後果
