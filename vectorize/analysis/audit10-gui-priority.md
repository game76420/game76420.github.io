# 第十輪全方位審計詳細修改報告（GUI優先，2000+項）
日期：2027-01-01。原版 exe/dll 未執行；證據：strings/objdump/stylesheet/IAT立即數/偽C定義/DLL反組譯常數與呼叫圖交叉驗證。原則：絕對證據才修正，推定標明不擬合，不複製原版程式碼/圖示/長文字。
子報告：audit10-partA-pages.md、audit10-partB-behavior.md、audit10-partC-core.md（逐項表與行號以子報告為準）。

## 統計表
| 域 | 比對 | 結果 |
|---|---:|---|
| A GUI頁面/表單按鈕/文字/尺寸/顏色/狀態 | 1086 | OK730 部分306 錯誤0 缺口31 無證據19；修正11組 |
| B GUI事件/精靈流程/快捷鍵/對話框/持久化 | 705 | OK648 部分46 缺口10 無證據1；修正9組 |
| C 核心函式/公式/常數/分支/結構+flagShadow | 1258 | 一致934 推定偏離100 證據不足224；修正F1–F10 |
| 合計 | 3049 | GUI 1791（≥1200）、核心 1258（≥800） |

## 逐項修正清單
### A域（src/main_win32.cpp）
| # | 原版證據 | 我方原狀 | 修正後 |
|---|---|---|---|
| A1 | strings QLabel color #006600/#000066 | 標籤黑字 | 建議#000066、已選取#006600（對應推定標明） |
| A2 | Type AA 說明粗體+斜體#660000 | 一般文字 | 已抗鋸齒粗體、最常見類別斜體紅 |
| A3 | Detail三頁依類型文字 | 固定文案 | updateDetailTexts依selectedType切換 |
| A4 | stylesheet sidebar僅左邊框140 | 無/全框 | 左邊框140線 |
| A5 | More Options :open無位移 | pressed位移 | 不位移 |
| A6 | 進階群1/2就地色票18/24 | footer繪製 | 群內色票列h128/h194 |
| A7 | Export Bitmap列佈局證據 | 簡化列 | Size標題/Original/寬高Scale三列 |
| A8 | objdump縮圖外框112x154圖100x100 | 無縮圖牆 | 批次縮圖牆+快取+破圖紅叉 |
| A9 | Batch Add Images WizardButton | 小按鈕 | 334x100大按鈕 |
| A10 | Show Export Folder WizardButton | 小按鈕 | 334x100大按鈕 |
| A11 | — | 註解吞碼oy/oid | 修復 |

### B域（src/main_win32.cpp，audit10B標記16處）
| # | 原版證據 | 我方原狀 | 修正後 |
|---|---|---|---|
| B1 | help Compare=palette image | 按住顯示原圖 | 顯示最近調色盤色，放開彈回 |
| B2 | help工具deselect/回前工具 | 無 | 再點回Pan、取色後回前工具 |
| B3 | 精靈Auto Next重算 | 直接跳頁不重算 | applyPreset+goAfterWork |
| B4 | 雙擊覆寫確認 | 拒絕仍前進 | 拒絕不前進 |
| B5 | 語言順序id0-4+重啟提示 | 順序錯/自創鍵 | 更正順序、移除batch_directory副作用 |
| B6 | help Update開瀏覽器 | 文案不明 | 坐實文案、明示不連原廠端點 |
| B7 | export_directory共用 | 批次獨立 | Browse/killfocus共用持久化同步 |
| B8 | deleteSelectedPressed槽 | 無Delete鍵 | 批次清單Delete移除 |
| B9 | Alt-E證據 | 無 | 聚焦Bitmap寬度欄 |

### C域（src/engine.cpp，flagShadowSplit:3702等）
| # | 原版證據 | 我方原狀 | 修正後 |
|---|---|---|---|
| F1 | f0-f41特徵公式/CSV表頭 | 未還原 | 全公式實作含f41殘差、鏡像邊界、sentinel |
| F2 | shadowing/notFalsePositive決策樹 | 未還原 | 17閾值+三層分支 |
| F3 | splitFlagged全流程 | 未還原 | 24鄰rebuild/貪婪swap/keep-revert/progress |
| F4 | 管線接線順序 | 無flag階段 | fixed/flexible分別接線、非AA不跑 |
| F5 | Shared+264無寫入者 | 推定1 | 改0（標推定，keep10→194） |
| F6-F10 | 見子報告逐項 | — | 特徵/快取/防護等 |

## 差分驗證
Samples節點：Small225/Blending407/Transparency flexible 2087→1233（33色47路徑）/Without245；官方128/381/253/280。Transparency未達253原因：官方形態同fixed（我方fixed377），flexible逐段色本不應等於253，上游249段碎段化為主因，無證據不改門檻。人物圖14839→3491節點。ASAN/UBSAN通過。zig -s編譯exe 2.4MB。未Windows實機驗證。

## 未修正原因
- Flatten Recommended：欄位讀寫坐實，推薦值來源/門檻未分離，不自創啟發式。
- Export Bitmap獨立頁：進入流程無證據，維持區段佈局對齊。
- stylesheet清單形態主體、批次縮圖捲動/佔位、Update網路/語言實際切換（邊界）、登錄鍵名10個原版不存在（改名破壞設定，只更正判定）。
- 核心：Shared+264生產值推定、advanced關shadow無Settings欄、PQ平手序、cache語意、上游碎段化。
