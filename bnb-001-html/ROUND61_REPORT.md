# 《彈水阿給》第六十一輪熱修（fixed61）

## 結論
手機豎版三顆動作按鈕（丟球／引爆／彈簧鑽頭）放高一點，
暫停移到三顆還下面、水平放中間、控制區最底部，最不容易按到。
只改手機豎版（新增 CSS 全在 pointer:coarse+portrait 媒體查詢內），
電腦版與手機橫版不動。主畫面維持滿寬最大、八人同一排、
左方向右水球；只借掌機排列法，無遊戲機造型。

實質修正 1 項版面調整（三個面向：三顆上移／暫停下移至最底部／
暫停置中），清單 52 項全 PASS（HTML 適配修正斷言 6／驗證 46，
誠實分計），AI 8 場隨機圖全到結算（Xmas09/Ocean09/Factory06/
Forest07/Cemetery01/Ocean12/Tomb06/Tomb13，30.3–58.8s，
20 秒後 setTimeLeft(15) 加速揭露）、JS 錯誤 0、404 為 0、
205/205 地圖、解壓 file:// 雙擊桌機到結算＋豎版暫停位置正確 errs 0。
原版只靜態分析未執行，未改遊戲規則；手機排列屬 HTML 適配揭露。
空間同步與 GitHub 交主代理（fixed61_space 已備妥，與 fixed61 逐檔
一致；diff 僅 index.html 版號、css/style.css、README.md）。

## 量測
- 豎版 390x844：三顆 y=701（fixed60 y=768，上移約 67px），
  bottom=756；暫停中心 x=195＝視窗中心，y=788（間隔 32px），
  bottom=828/844。
- 豎版 360x800：三顆 y=661（fixed60 y=730，上移約 69px），
  bottom=712；暫停中心 x=180＝視窗中心，y=746（間隔 34px），
  bottom=786/800。
- 豎版刻意點暫停 paused、點畫面繼續 playing、滑入／滑出放開不誤觸。
- 橫版 844/915 畫面置中左方向右水球、八人側欄直列迴歸不變；
  桌機八人側欄直列、舞台 1067px 迴歸不變。
- 未測：真機 Redmi Note 14 5G、真實 FB App（headless + FB UA 模擬），
  請使用者豎版同位置驗證。

## 打包
完整版 bnb_all_in_one_rerun_round61.zip（10,564,543 B，
SHA-256 74e9e6e673b19738e27ca951f49f17ac3361d93dad7c52d177255608aa32ae6d，
解壓雙擊 index.html 即玩，勿在壓縮檔內點開）；空間版同 SHA。
