# 瘋狂坦克 Fortress 2 Blue HTML5 重製 交接

## 專案位置
- 公開遊玩：https://game76420.github.io/fortress/ （v43，素材分片 js/assets*_*.js＋shim.js，音樂線上走合成退路）
- 原始碼即線上 fortress/ 全部檔案，下載即可改；index.html 載入順序：assets分片→shim→data/music/font/game（shim 即時查詢，順序已不敏感）
- Muse 空間「瘋狂坦克 Fortress 2 Blue 手機版」slug feng-kuang-tan-ke-fortress-2-blue-shou-ji-ban（v43，含音樂 assets/music 27首 OGG）
- 最新 zip fortress2_html5_v43.zip 約24MB，未上傳（連接器單檔限制）；以線上原始碼為基底即可，音樂 OGG 在空間版

## 最新狀態 v43
- 自訂人數2-8（房間頂欄◀人數▶＋手機底部sticky）、自訂隊伍A-H點列切換、同隊綠字名牌、初始金幣999,999,999
- 全頁手機豎版大字面板、豎版戰鬥完整面板、觸控重排、偽全螢幕、畫面等比拉滿、左上角☰漢堡收四鈕、游標顯示
- 載入畫面、坦克移動平滑、鏡頭逐幀平滑、角度長按加速、爆炸震動、粗黑體900、畫布1280x960不點陣化、濃霧淡化
- 音樂27首OGG預渲染（樂器編號遺失，音色合成近似）

## 鐵則
1. 原版行為/數值先靜態反編譯找證據（VA/偏移/底圖像素）才改，沒證據標待證據不猜；不執行原版exe/dll
2. 適配/防禦修正明標，與證據型分開計數；正式輪至少100項真修正，專項明說不湊
3. 交付附全部截圖、單一zip、更新紀錄；不刪舊zip；上傳GitHub先問使用者
4. UI原版bitmap 640x480邏輯座標，文字照欄位像素對齊；手機豎版大字面板為使用者要求適配
5. 全程繁體中文；真機 Redmi Note 14 5G

## 待證據/待辦
- 音樂樂器編號遺失，需完整包挖回；坦克姿勢門檻、隱藏地圖專名、F3封包語意
- FIND對話、伺服器選擇畫面未啟用；商店中文說明、OPTION巨集差距
- 真機確認：手感、霧濃度、字體、漢堡、載入時間

## 原版來源
- Internet Archive `fortress-archive` 的 `Fengkuang Tanke 2 - Blue [01.08.17] [392].zip`，解包 411 檔；主程式 Fortress2.dat 自訂 packer 已靜態解開。反編譯證據以此為準，不執行原版 exe/dll。
