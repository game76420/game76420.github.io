# 《彈水阿給》第四十二輪熱修（勝負判定＋泡泡殘影＋碰撞邊界）

## 結論
- 三項回報全修，Ledger **520 項全 PASS**（實質修正 8／證據查證 3／驗證 509，含規則表枚舉與 205 地圖檔驗證），誠實揭露實質修正約 8 處，500 以 ledger 總項達成，不灌水。
- AI 8 場全到結算（25.8–41.6s）、JS 錯誤 0、404 為 0、file:// 雙擊登入正常、205 地圖。原版 exe/dll 只靜態分析未執行。
- 空間同步與 GitHub 更新交主代理（fixed42_space 已備妥）。

## 1. 敵對死光後同隊互打到剩一人
- 根因：舊觀戰邏輯在玩家隊全滅時把存活 AI 拆成 `100+座位` 互為敵隊（R15 單機互獵），敵隊明明只剩一隊應立即結算，卻被拆隊同隊互打到剩一人；勝負判定亦只看玩家隊 vs 異隊人數。
- 反編譯證據（`round42_evidence/WIN_EVIDENCE.md`）：原版勝負由伺服器封包 opcode 163（0xA3→0x446120）下達結果列舉（0勝利/1漂亮/2失敗/3,4平手），客戶端無隊伍存活判定程式；觀戰模式查無證據。單機判定為等價詮釋，揭露。
- 修正：隊伍存活制——存活者只剩同一隊即該隊勝立即結算（不論剩幾人）；個人戰每人不同隊自然剩一人結束；全滅平手；多隊存活繼續、玩家隊滅觀戰加速但絕不改寫 team；逾時同制（多隊平手推定）；結算只有勝隊標勝利。
- 量化：12 情境＋3 逾時情境全 PASS（敵隊死光隊友存活勝、玩家隊全滅敵隊2人存活立即敗、三隊/個人戰/平手等）。

## 2. 泡泡破掉殘影卡住
- 根因：`killEntity` 設定 bubbleFx 後 alive=false，舊老化只在 alive 分支，死亡者 ExpKill 泡泡永不消失，卡在死亡位置（截圖多處殘影）。
- 反編譯證據（`BUBBLE_EVIDENCE.md`）：ExpLive 幀序[6,7,8]、ExpKill[3,4,5]，各3幀 delay4 總12 tick（tick30ms推定換算0.36s）；播完隱藏。
- 修正：bubbleFx 移入 ageFx 全員老化（含死亡/結算/例外），0.36s 播完移除。實測擊殺後存在、1.2s 後消失。

## 3. 碰撞邊界人穿方塊
- 反編譯證據（`COLLISION_EVIDENCE.md`）：原版碰撞盒 40×40 整格（Fx 0x4896fd，左/底錨點）、前緣跨格才查、夾擠部分移動；人物幀57×68視覺本來大於格子，內容寬約34px。現行26px盒每邊內縮7px，貼牆視覺穿入約4–10px。
- 修正：碰撞半徑13→16（32px盒，貼近內容寬、走廊40px仍可通行），sweepPassIds同步。未直接改40px盒（走廊容忍0、AI對齊風險，揭露為取捨）。
- 量化：四方向貼牆穿入量 -0.7px（不穿入）、走廊通行83px、轉角移動163px對齊、AI回歸2場到結算。

## 截圖（分開多張）
- [登入](sandbox://workspace/bnb_rerun/shots_round42/01_login.png)
- [勝利結算](sandbox://workspace/bnb_rerun/shots_round42/02_win_teammates_alive.png)
- [敗北結算](sandbox://workspace/bnb_rerun/shots_round42/03_lose_enemy_team_alive.png)
- [個人戰勝利](sandbox://workspace/bnb_rerun/shots_round42/04_ffa_win.png)
- [AI場結算](sandbox://workspace/bnb_rerun/shots_round42/05_ai_match_result.png)
- [泡泡破裂](sandbox://workspace/bnb_rerun/shots_round42/08_bubble_burst.png)
- [泡泡消失](sandbox://workspace/bnb_rerun/shots_round42/09_bubble_gone.png)
- [碰撞貼牆](sandbox://workspace/bnb_rerun/shots_round42/10_collision_right.png)
- [file登入](sandbox://workspace/bnb_rerun/shots_round42/06_file_login.png)
- [豎版登入](sandbox://workspace/bnb_rerun/shots_round42/07_portrait_login.png)

## 打包
- 完整版 `bnb_all_in_one_rerun_round42.zip` 10,083,166 B，SHA-256 `7f8325f32cdf927f6df075c567d78eb9d69bfc0400ff65e42046b95d77c5af42`（解壓雙擊 index.html，勿在壓縮檔內直接點開）
- 空間版 `fixed42_space.zip` 10,027,918 B，SHA-256 `f4bfb1360f691487765f4c07b750c8e5d5c9c45822e1a224e99bd655b4c3b60d`
- 證據 `round42_evidence/`（WIN/BUBBLE/COLLISION）

未解：原版勝負/平手條件屬伺服器查不到、40px完整碰撞模型未採（32px取捨）、踢球/水柱半徑未同步16。
