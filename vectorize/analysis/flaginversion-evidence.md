# flagInversion 完整判定證據（align3，2027-01-01）

來源：偽 C `engine_project.dll.c` 逐行核對（不複製程式碼，公式轉錄為規格）
+ `residual-gm-air.md` §2.4。實作：`src/engine.cpp` smoothAllChains 內
detectAnti（取代舊嚴格交叉近似）。

## 確定

- setNodeInversionState（L20975）：state bit1 置位 → count(+30)=3、
  flags(+29)|=0x16，回傳 bit1 原先未置位；否則 flags|=0x04 回傳 0。
- isPointOnLineSegment（L20996）：垂距 |cross(unitDir, pt-a)|<1e-4 且
  投影在段內；投影在外時僅端點重合（dist2<1e-8）算在段上。
- findIntersectionCrossProductSign（L21037）：cross(d1,d2)=0 回 0；
  任一端點在對方段上回 ±1；真交叉回 ±2；符號 = cross(d1,d2) 之號；
  參數式 v40=cross(d2,p1-p3)、v41=cross(d1,p1-p3) 判內部。
- findIntersectionCrossProductSignOnUnitCircle（L21178）：四點減中心
  後單位化（長度 0 保留差向量）再做上式。
- findRayIntersectionCrossProductSign（L21285）：端點在射線直線
  （容差 1e-4）回 ±1，穿段回 ±2，符號公式逐式轉錄。
- computeInsideNormal（L24389）：u=unit(prev-p)、w=unit(next-p)；
  A=u+w、B=(u.y-w.y, w.x-u.x)；|A|²>|B|² 取 A（w.y·u.x-u.y·w.x>0
  時取反），否則取 B；最後單位化。
- computeBaseSignOffset（L24769）：節點數 ≤2 回 2；由 node 沿
  inside normal 射線，對其餘邊（排除相鄰兩邊）求 raySign 和；
  和偶數回 2-和，奇數（bad parity）回 2。
- flagInversionNodesForRegion（L24988）：先算 base（node 0），清除
  本環 node 低 nibble；逐邊 i 只與 node i 出現表的邊比對：
  同邊（同 region 且 node[j+1]==node[i+1]）走 OnUnitCircle，段為
  (node i, node i+2) 對 (node j, node j+2)、中心 node i+1
  （本輪坐實，更正舊「第二點身分推定」）；異邊四端點互異走
  interSign，絕對值計 v100、同 region 符號計 v28。v108+=v28；
  v100≠0 標兩端點；v100=0 且 base+v108≠0 標 node i+1，
  連續 >20 重算 base（node i）、v108=0、計數設 -2147483647；
  否則只置已檢查 bit、連續計數歸零。
- flagInversionNodes（L25429 附近）：先衰減 count>1 者，再逐 region。

## 映射（架構差明示）

- region 環由 chain comp 兩側組環；環方向以環內面積為準
  （實測坐實：洞環若以 segment 側定向，base=2 全節點誤標，
  Small 節點 225→2901；改環內定向＋同環兩側去重後回 225）。
  inside 指環內而非 segment 側，與原版 region 環約定一致推定。
- node 身分：chain 內部點 (ci,idx)；開鏈端點以初始座標合併。
  端點在本架構固定非變數，標記只計變數節點（原版全節點可動，
  新標記回傳數因此可能小於原版，影響 CG reset 觸發頻率）。
- onlyRegs 過濾以環兩側 identity（seg/label）任一命中為準。
- 組環在 junction 選下一 use 為首個起點吻合者（原版環序由
  BoundaryTracer 決定；pinch 點可能組出不同環分解，推定）。

## 差分驗證（自動模式，修正前→後，官方）

| 樣本 | 色/路徑/節點（後） | 修正前節點 | 官方 segments |
|---|---|---:|---:|
| Blending Small | 2/8/225 | 225 | 128 |
| Blending | 6/15/407 | 395 | 381 |
| Transparency | 94/384/2993 | 2993 | 253 |
| Without Blending | 2/8/245 | 245 | 280 |
| 人物圖 236x359 | 200/490/14839 | 14839 | — |

Transparency/人物圖色數爆炸為並行段身分/顏色診斷改動中的樹狀態，
修正前後相同，非本輪造成。ASAN/UBSAN Blending exit 0、節點一致。
對照圖 test/compare_align3.png。未 Windows 實機驗證。
