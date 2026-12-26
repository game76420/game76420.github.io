# 《彈水阿給》第五十一輪熱修完成（滑動控制被當文字選取／FB 內建瀏覽器）

## 結論
網友反應「滑的時候控制方向按鍵會被當成文字選取起來就沒辦法控制了」，
使用者補充是在 FB 裡面直接點。根因找到並修正：fixed50 只有觸控按鈕本身
`user-select:none`，搖桿與各容器、畫面文字皆可選取且無長按 callout 防護，
FB 內建瀏覽器滑動/長按選取文字後瀏覽器接管手勢（pointercancel），
搖桿方向歸零失控。fixed51 全域防選取＋防 callout＋防拖曳＋JS 事件守衛，
輸入框保留可編輯、選圖清單保留上下捲。

Ledger **2936 項全 PASS**（實質修正 13／驗證 2923，誠實分計；
驗證中 2680 項為三種版面逐元素 computed user-select 稽核，205 項為逐地圖載入，
不灌水宣稱實質修正數）。AI 8 場隨機圖全到結算
（Tomb03/Tomb01/Ice05/Village12/Forest11/Kart13/Cemetery16/Cemetery15，
30.6–62.4s，第 20 秒 setTimeLeft(15) 加速揭露）、JS 錯誤 0、404 為 0、
file:// 解壓雙擊進遊戲正常、205 地圖。
原版 exe/dll 只靜態分析未執行；空間同步與 GitHub 交主代理。

## 修正（HTML 適配，非原版規則，揭露）
證據見 `round51_evidence/SELECTION_EVIDENCE.md`。
- CSS：`html,body,#wrap,#wrap *` 禁選取＋`-webkit-touch-callout:none`；
  輸入框例外保留 `user-select:text`；圖片/canvas 禁拖曳；
  `#touch`/搖桿/觸控按鈕/`.screen` `touch-action:none`；
  `.tsm-list`/`#dlg-list` 保留 `pan-y` 捲動。
- JS：`selectstart`/`dragstart`/`contextmenu` capture 擋（輸入框放行），
  `selectionchange` 清殘留選取。

## 驗證（FB 情境模擬，揭露限制）
- 無真實 FB App 真機；Playwright Chromium 模擬 FB Android in-app UA
  （`[FB_IAB/FB4A;...]`+`wv`）豎版 390x844、橫版 844x390、桌機 1280x800，
  實走登入→頻道→大廳→準備→選圖→遊戲→結算。
- 拖曳選取：登入畫面/大按鈕區/遊戲畫面/橫版/file:// 拖曳後選取文字皆空字串
  （fixed50 同法拖曳會產生選取，已重現）。
- 搖桿滑出範圍方向持續（right→持續非空）、放開停止、途中無選取。
- 長按守衛：contextmenu/selectstart/dragstart 皆被擋，輸入框 selectstart 放行，
  帳號框可輸入可選取。
- 豎版選圖清單 `touch-action:pan-y`、124 列可捲（scrollH 7959 > clientH 408）。
- 截圖 `shots_round51/` 9 張分開。

## 未解／未測
真實 FB App（Android WebView／iOS WKWebView）長按行為無法在此環境完全複刻，
請使用者/網友在 FB 內實測回報；真實手機手感未測。
其餘未解同前輪（商店價格/掉落公式/Blind/Waterproof/碰撞 40px 全套等伺服器或無證據不自創）。

## 打包
- 完整版 `bnb_all_in_one_rerun_round51.zip`（10,177,472 B，
  SHA-256 `ec8d1d35ae98cb969aab54d092a32b23b4538d535e4f03d4d937398e1eb0f36b`，
  解壓雙擊 index.html，勿在壓縮檔內直接點開）
- 空間版 `fixed51_space.zip`（同 SHA，`fixed51_space/` 與 fixed51 逐檔一致）
- 附屬包 `round51_extras.zip`（報告/清單/截圖/證據，SHA 見交付訊息）
