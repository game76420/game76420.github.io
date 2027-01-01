# 影片對照（使用者提供 YouTube e18_tWq-L70，僅對照不抄圖）
影片為舊版（v1.15）操作錄影。對照結果，寫程式仍以反組譯證據為主：

## 影片可見、且與證據一致
- sidebar 在右側（固定寬 357 證據），預覽佔左側大面積、棋盤格底
- 標題框 #babbd9 在 sidebar 頂部，右側 Help 按鈕
- 選擇題大按鈕：左圖示框、右標題+說明，選中橘色
- 底部導覽在 sidebar 下方：Start Page / Back / Next 三顆
- 浮動工具在預覽左緣：方向鍵、垂直 zoom 滑桿、圖層開關 Bitmap(B)/Vector(V)/Paths
- 處理中頁：齒輪圖＋綠色進度條（stylesheet 綠 chunk 證據）
- Review 頁：Done Reviewing 大按鈕、Improve Result 群組（Detail Level 三鈕、
  Colors 兩鈕、Current Palette 色票、Advanced 三鈕）、Skip this page checkbox
- 狀態列：左圖片資訊、右縮放%+網址+版本

## 影片可見、證據未涵蓋（標推定，不直接抄）
- 浮動工具的確切垂直位置（resizeEvent 定位，證據只知 grid 間距 1）
- 預覽圖片置中且四周留棋盤格邊距的比例

## 本實作調整
- 面板移至右側（357），預覽在左；圖層開關、縮放滑桿靠預覽區
- 圖示框用自繪簡單圖形，不用原版圖
