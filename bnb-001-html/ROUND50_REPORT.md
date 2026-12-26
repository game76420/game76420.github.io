# 《彈水阿給》第五十輪完成（反編譯查證 111 項實質修正）

## 結論
- 使用者要求「至少 100 個項目修改、不能自己創造規則」完成：**實質修正 111 項**（四路宣稱 124 項，B/D 重疊 11 項、B/C 重疊 2 項去重後 111），逐項反編譯證據見 `round50_evidence/workA–D/*_fixes.md`。
- Ledger **442 項全 PASS**（實質修正 111／驗證 331，誠實分計不灌水）。
- AI 8 場隨機圖全到結算（Village10/Ice02/Forest13/Kart13/Cemetery03/Mine03/Ocean20/Forest08，23.0–50.5s，setTimeLeft 加速揭露）、JS 錯誤 0、404 為 0、205 地圖、手機豎版選圖選單無橫向溢出。
- 原版 exe/dll 只靜態分析未執行；空間同步與 GitHub 交主代理。
- 交付前搜圖比對網路原版遊玩畫面（僅參照）：HUD 右欄、LUCCI 底欄、村莊房屋樹木版面方向一致；修正依據全為反編譯。

## 四路修正摘要
- **A UI 40 項**：toggle/push 狀態幀證據鏈（CA 0x417ac0、Fx 0x4b569e）修正頻道/大廳/對話框 checkbox hover 與已選幀、BtReady/BtShowAll 持久選取誤用、Mine 選取同步、原生尺寸座標、停用幀 frame002/004。A14 BtSelBomber 依 style 0x21 更正 R31 為 push（數值證據，揭露）。
- **B 玩法 31 項**：基礎掉落池補 MaxPower/Hollow/Skeleton0/1、氮氣 10 tick、卡丁燃料 680 tick 全模型、輸送帶 2px/tick、滑倒/Faint/Throw/Drill 定身、OT 幀序 delay 逐項、CoinEff/SmallNice 公式。
- **C AI/地圖 27 項**：footprint 左下錨點定版更正、A 地面硬阻擋（Island/Waterway/Cliff/static footprint 共新增 2,730 格）、可推箱系統 3,166 格、Diver 水格更正、輸送帶出口推動、Village00 傳送與出生點、Kart Lap/Gas、AI 推箱/避帶/傳送/加油。
- **D 商店/資料 13 項（去重後）**：地圖池 Lucci/RedDevil 恢復、chacc Lucci 幣別頁、數字幀原生尺寸、地圖尺寸寬 X 高、FxLang 原文、旗原生寬、陷阱方向幀。

## 驗證
- 四路專項測試 18+30+23+29=100 PASS；整合實玩桌機登入→頻道→大廳→商店→開房（房名空白）→準備→選圖→遊戲→結算，截圖 `shots_round50/` 10 張分開。
- file:// 解壓雙擊驗證見打包後測試紀錄。

## 未解／推定揭露
傳送觸發格、輸送帶位移換算、加油速率、可推箱滑動時長、動作定身、GasRight 格身分、Mine 選取態、腳印左右腳對應：推定已標明。商店價格/目錄、掉落公式、Blind/Waterproof、碰撞 40px 全套、階級給點：伺服器或無證據不自創。真實手機手感未測。
