# 第七輪全方位審計（GUI 優先，1000+ 項）

日期：2027-01-01。原版 exe/DLL 未執行；反編譯證據（strings/objdump/stylesheet/IAT 立即數、DLL 偽C）對照 src/main_win32.cpp、src/engine.cpp/h。專攻 audit6 錯誤/缺口，不重複已修項。
子報告：audit7-partA-buttons.md、audit7-partB-behavior.md、audit7-partC-core.md。

## 統計

| 子域 | 比對 | OK/一致 | 錯誤 | 缺口/部分 | 無證據/其他 |
|---|---:|---:|---:|---:|---:|
| A 表單按鈕/頁面控件+流程專章 | 442 | 222 | 150 | 44 | 26 |
| B 流程/快捷鍵/對話框/持久化 | 449 | 277 | 0 | 165 | 7 |
| C 核心代碼抽查 | 440 | 380 | 已修19 | 59 | 1 |
| **合計** | **1331** | **879** | — | — | — |

GUI 合計 891 項（≥700），核心 440 項（≥300）。

## 精靈順序流程專章

Load → Wizard Mode → Image Type → Transparency（僅 alpha）→ Color Mode → Palette（僅自訂，來源返回）→ Quality/Detail → Working（覆蓋狀態）→ Review → Export。
Basic 逐頁；Advanced Next→Export、Back→Wizard Mode；Fully Automatic Next→Review（Skip→Export）；Skip 直達 Export 且 Back 回 Review；編輯/背景/疑難排解/批次子頁來源返回。逐頁進入條件/Back/Next/分支圖表見 partA（72 項）與 partB（18 列）。

流程修正：載入/貼上/Recent/拖放 Working 完成後才進精靈模式；Color Mode Custom Next 才進調色盤、Quality Back 逆序回調色盤；Review Next→Export、Export Next 末頁停用；Hand-pick 回精靈模式；Improve 跳疑難排解專頁；Batch Back/Next 修正。

## 本輪修正重點

GUI：B/V 按住暫顯放開彈回、Paste 分類同步、過大圖對話框、Help 擋底層、Working 第二進度條、Saved 設定命名/rename/delete/四動作、持久化補 30+ 鍵、Undo/Redo enable 同步、Drag 雙擊開啟、導覽列不壓狀態列、Paste 圖示、調色盤 pitch/框、Flexible 停用群、Review Skip 位置、Export 單組上移、18 mnemonic、批次 24 色上限等（A 24 組 + B 多項）。
核心：cluster 死段、孤兒洞多探針、sanitize 補齊、索引/防護多項；cluster ref colorF 與 final=0 factor 複核反駁不改（證據顯示現行正確）。

## 未修正（老實講）

stylesheet 逐控件狀態、合併頁未拆（Batch 三頁/進階19群/Export adv）、剪貼簿預覽、Current Palette、工具列浮動、Recommended 硬編碼、Update 網路檢查、疑難排解內容推定、regionCount 證據不足。未 Windows 實機驗證。

## 驗證

zig -s 交叉編譯 exe 通過；CLI Samples 節點 225/407/2087/245 不變（官方 128/381/253/280，Transparency flexible 已知模式差異）；preset 531/531、classify 53 門檻全等；ASAN 通過。
