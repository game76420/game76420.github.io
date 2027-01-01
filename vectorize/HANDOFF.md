# 交接詞（給下一個 AI）

## 專案背景
使用者張張書維提供參考軟體核心 dll 與安裝包，要求做「以此算法為核心的
單一 exe 工具」，繁體中文介面。早期 v1–v3 已作廢，現行版在 src/。
使用者實機測試回報截圖，逐輪修正；新指令取代舊確認問題，不要追問累積問題。

## 證據原則（最重要）
- 必須反編譯找到絕對證據才做，不做功能擬合、不自創。
- 證據與推定分開標明；查不到就標明，不硬做、不調參數湊節點數。
- 截圖只是參照，修正以反編譯證據（偽C定義＋反組譯常數/呼叫圖）為主。
- 不複製原版程式碼/圖示/長文字；圖示自繪類似元素。
- 每輪：盤點缺口依影響排序→深挖證據→原創實作→Samples 差分→
  詳細修改報告→打包 exe+原始碼。GUI 優先時含精靈流程與表單按鈕逐顆檢查。

## 現況
- 第十九輪審計完成（analysis/audit19-gui-priority.md），第二十輪進行中：
  使用者截圖指 Image Type 頁多模式列/標題/說明段、Recommended/Selected
  位置不對；Transparency 頁形態不一樣（缺說明段、Change Custom Color 群形態）。
- Samples 節點 133/397/320/245（官方 128/381/253/280），拓撲一致。
- 一致性約 86.5%（部分半分 92.7%）；核心域約 93%。
- 人物圖顏色已恢復（flexible 調色盤根因），節點仍偏多。
- exe 約 2.4MB，Win64 GUI，只依賴系統 DLL；未實機完整驗證。

## 檔案結構
- src/engine.h/.cpp 核心（分類/調色盤/分割/SubPixel/平滑/貝茲/writer）
- src/image_io.cpp PNG/BMP/PPM 解碼；src/main_win32.cpp GUI；src/main_cli.cpp
- analysis/*.md 127 份證據/審計報告，先讀最新 audit 與 gap inventory
- release/點陣圖轉向量圖.exe

## 編譯
Windows（zig 交叉編譯）：
```
zig c++ -target x86_64-windows-gnu -O2 -s -std=c++17 -municode \
  -Wl,--subsystem,windows -o 點陣圖轉向量圖.exe \
  src/engine.cpp src/image_io.cpp src/main_win32.cpp \
  -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid
```
Linux CLI：`g++ -O2 -std=c++17 -o vectorize_cli src/engine.cpp src/image_io.cpp src/main_cli.cpp`

## 未修正清單
- Image Type / Transparency 頁形態（第二十輪優先）
- Flatten Recommended 偵測算法、Export Bitmap 獨立頁進入（無證據）
- stylesheet 逐控件、捲軸/DPI、Saved 列形態
- junction wedge、GM island、VmController token cache、VectorImage 幾何
- Update/語言切換（不做）、授權/試用（不做）

## 下一輪任務
完成第二十輪：2000+ 項 GUI 優先審計＋流程專章，修正 Image Type/
Transparency 頁（證據為主），詳細報告 analysis/audit20-gui-priority.md，
打包 exe+zip，回報一致性百分比。

## 禁止事項
- 不上傳/散布原廠 dll/exe/安裝包/反編譯 .c/原廠圖示。
- 不擬合調參湊節點；不宣稱未驗證的實機結果。
- 不擴大使用者指定範圍順手改無關行為。
