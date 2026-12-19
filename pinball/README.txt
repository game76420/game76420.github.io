3D 彈珠台 — 太空軍校生（Space Cadet）HTML 重製 Step107
====================================================

開啟方式：用瀏覽器開 index.html（建議用本機伺服器或直接開檔；
音效/音樂以 fetch 載入，直接開檔 file:// 時部分瀏覽器會擋，畫面與玩法不受影響）。

操作（原版預設鍵，EXE 字串表實查）：
  左擋板 Z、右擋板 /、撞針 Space（按住蓄力、放開發射，2.5 秒蓄滿）
  撞桌 X（左）/ .（右）/ ↑（底），按住太久會 TILT（meter 制）
  F2 新局、F3 暫停、F4 全螢幕、F1 說明、M 音樂、S 音效
  手機：點台面左/右半邊打擋板，按住右下紅鈕蓄力發射
  玩家 1–4 人輪流，每人 3 球
  蓄力參考：約 0.6 秒（charge 25）到頂部 lane 拚技能發射，
  約 0.75 秒以上繞圈；太弱球會落回撞針可重發。

Step2 物理核對（EXE 反編譯 + DAT 參數，報告 audit_physics_exe.md /
audit_physics_dat.md / audit_feel_baseline.md）：
- 重力 25*sin(0.5)=11.986（table 屬性305，EXE 0x101a5ab），Step1 誤用 22。
- 線性空氣阻力 accel -= vel*0.2（屬性701，0x10173e7，含 x 隨機抖動）；
  最大速度 60 = 球半徑0.3*200（0x1015642），Step1 誤用 40。
- 碰撞公式 0x1017883：dir/speed 模型，301=切向保留、302=彈性
  （Step1 對應相反：牆壁彈性誤用 0.8、原版 0.5），401=boost 閾值、
  402=boost 量沿法線加入。swept TOI 每幀最多 10 次（0x1014a68），
  無低速反彈抑制。
- Bumper boost：attack 17（閾值2.5）、launch 12；target 5（閾值3）；
  slingshot 18（閾值1，含 v_rebo3/4）；outlane kickback 55；
  kickout/蟲洞 35 依 404 方向彈出（Step1 方向有反號）；重力井 45。
  launch bumper 在坡道上層（602=2）不再擋主球。
- Flipper：等角速度線性，舉起 0.04s / 放下 0.08s（804/805，
  30.4/15.2 rad/s），材質354 切向0.5/彈性0.75，803=0.9 boost
  依 0x101be06 計算啟用（EXE 閾值傳 1e9 疑似不生效，屬推定）。
- Plunger：蓄力 0-100、+40/s、2.5 秒滿（0x1017314），初速
  -charge*(1+rand*0.1) clamp 60、無最低初速（0x101875f）。
- Nudge 衝量 (±1,+0.5)/(0,+0.5)，0.4s 後或放開反向衝量；
  tilt meter 按住+4/s、放開-1/s、>0.5 警告、>1.0 TILT（0x1014c62）。
- 單向門通行方向由端點順序法向推導（s_onewy=(dy,-dx)、v_gate 相反），
  Step1 猜測表有 4 段反向已修正；發射道閘門 s_onewy1 不碰撞
  使弱發射球能落回撞針（推定）。
- 蟲洞停留 2.0s（407）後傳送部署槽以 35 向上射出；kickout 停留
  依 306（0.9/0.2 推定）；旗幟穿過速度保留 0.65（1202 推定）；
  球 sprite 依 501 y 門檻表選幀。
- 靜止接觸（穿透低衝擊）只消法向速度，避免斜面滾動爬行（模型修正）。

原版證據與資產：
- PINBALL.DAT 完整解析：541 group、318 bitmap、屬性600 牆壁幾何、
  材質（300）、kicker 參數組（400）、音效交叉引用（1100/1101/304/406）。
- 桌面/面板/sprite 由 DAT 抽出；物理在 DAT 座標系，投影透視擬合。
- 分數常數取自 EXE .data；17 使命、9 階軍銜取自字串表與陣列；
  音效用原版 WAV，音樂 PINBALL.MID 以 WebAudio 合成。

已知推定/待校：
- 使命目標次數、Class/Crash Bonus、燃料消耗、多球觸發、kickback
  每球一次規則、坡道腳本路徑（原版 1300 三角面片坡面物理）、
  重力井吸引強度與彈出隨機角、flipper boost 是否生效。
- 原資料夾缺 SOUND2/37/44/52/59/62 六個音效檔。

Step3 規則逐項核對（audit_rules_exe.md / audit_flow_exe.md /
audit_components_dat.md / audit_gamejs_bugs.md）
----------------------------------------------------
依 EXE 反編譯證實並修正：
- 加分核心：一般分乘場地倍率（等級0-4=1/2/3/5/10x）；使命接受/完成、
  墜毀獎分、頭獎、反射獎分不乘倍率。頭獎/墜毀累積器啟用期間累積每筆基礎分。
- Bumper 升級：attack 靠頂部航道 rollover 全亮、launch 靠坡道 rollover
  全亮，每球重置。已亮目標再打不給分。
- Target 組效果：1-3 旗幟升級→頭獎啟用→獎分啟用→獎分保留；
  4-6 一萬→五萬→加分球；7-9 倍率2/3/5/10x；10-12 燃料補滿；
  13-15 選使命；16-18/19-21 開左右踢回器閘門；22 開蟲洞。
- 使命：依軍銜分批候選、使命目標選第1/2/3候選（全亮第4）、坡道接受
  （需燃料>0），接受獎1/2/3萬、完成獎50萬-500萬逐使命，晉升靠
  outer_circle 18進度點累積；燃料耗盡放棄使命不降級。
- 燃料水位0-11，燃料航道設至下限1/3/5/7/9/11，頂圈目標補滿。
- 蟲洞：單獨目標開啟並循環目標色、旗幟推進顏色；對色得重玩球/鎖球
  （鎖滿3顆多球），錯色7500傳送目標洞，未開啟2500，進入即關閉。
  黑洞20000不鎖球。重力井50000、超空間踢出五階（1萬/頭獎累積器/
  2萬+中央柱/5萬+外道加分球燈/15萬+重力井）後才啟用。
- Kickback 每球兩側自動亮，目標組重新開啟，外道使用後熄滅，不給分。
- 掉球結算順序：重新部署→重玩球→墜毀獎分累積器（起始25000，
  獎分保留時不重置）→加分球→換人/下一球；TILT 取消重發與墜毀獎分，
  tilt meter 重置-2。無分數門檻 replay（原常數為使命完成獎）。
- 技能發射由 s_onewy4 燈位六檔計分並乘倍率；trip wire/中央柱/太空扭曲
  不直接給分（太空扭曲點獎分航道燈，返回航道亮燈25000/未亮5000）。
- 燈號映射修正（燃料目標/發射槽目標/蟲洞箭頭/升級等級/軍銜進度/
  lane/kickback/重發燈等）、bumper 音效改 kicker406、重力井音效57、
  面板數字改原版字形 sprite（9位分數）、rollover 僅亮燈時繪製。
- 程式錯誤修正：冷卻跨局洩漏、setTimeout 競態（改遊戲時間排程）、
  game over overlay 不消失、高分表損壞 crash 與名字跳脫、狀態未重置、
  bumper 刷分、感應器高速漏檢、TILT 後仍計分、手機觸控區改左右各半、
  多點觸控、失焦擋板卡住、按鈕焦點 Space 衝突、坡道入口不可達。
- 新增 F8 改鍵（存 localStorage）、演示模式按鈕（自動打法為簡化推定）。

仍屬推定（未證實）：
- 燃料消耗速率（1單位/15秒）、重新部署燈時長（12秒）、技能燈跑馬間隔。
- 部分使命次數（重返訓練4、援助5、衛星回收6、偵察2）與宇宙災難目標、
  時間扭曲階段細節、鎖球啟用條件（現行：得過重玩球後啟用）。
- 坡道/超空間仍為腳本路徑（原版1300面片物理），入口區與沿途事件時點推定；
  反射獎分累積方式、坡道燈階段、trek 燈進度、事件音效對應（soundwave 未解）。
- Step2 物理推定（flipper boost、單向門方向、重力井吸引等）維持不變。

【Step4】參考 GitHub 反編譯專案一次修正
參考來源：k4zmu2a/SpaceCadetPinball（https://github.com/k4zmu2a/SpaceCadetPinball）
授權：MIT License，Copyright (c) 2020-2021 Andrey Muzychenko。
本版依該專案的邏輯描述重寫/修正下列項目（未複製其程式碼與資產；
圖像音效仍抽自使用者提供的原版 PINBALL.DAT）：
- 鎖球/多球為 Full Tilt 專屬，原版蟲洞對色永遠 replay+5000；
  工具列「Full Tilt 多球」開關可啟用 FT 模式。
- 17 使命依原版定義逐個修正（獵蟲/外星人/援助/衛星/偵察/末日/
  宇宙災難/機密順序/時間扭曲/大漩渦八階段），第4候選補齊，
  無自動預選，晉升進度溢出丟棄。
- 燃料 bargraph 0-11 格段計時（滿格約72秒），0格到期才放棄。
- Re-deploy：過發射閘門後常亮5+閃5秒；re-deploy/replay 不重置狀態。
- Skill shot 改閘門累積（gate1+tripwire計數、oneway4計分、oneway10取消）。
- 累積器：crash 起始10000、lite16 使命完成點亮領取不重置、
  jackpot 領後旗標續存、booster 依燈況60秒倒退、reflex 雙5秒窗口、
  lite130 大獎序列。
- 衰減：倍率30秒、bumper等級60秒、hyper燈60秒、extra燈55秒、
  medal30秒且第三次起每次加分球、旗幟/頭獎/獎分燈60秒、中央柱55秒。
- 物理：flipper boost 公式（含 DistanceDiv）、坡道1300面片+圖層mask
  （mask1主台面/2坡道/4上層，導引力近似有向邊牆）、投影確切公式含z、
  120Hz子步、nudge左右對調、table外框牆 threshold5/boost15。
- 元件：popup target 打下隱藏組完成0.25秒彈回、solo target disable0.1秒、
  kickback 0.7+0.1秒時序、旗幟每幀計分不減球速、重力井/踢出器力場
  F=305u-v 與捕捉半徑、403為速度%、404不正規化、bumper等級幀、
  drain結算1.82秒、中央柱未啟用不碰撞。
- 燈號/音效：trek裝飾跑馬、goal使命標記、skill整組計數、
  soundwave事件音效對照（TILT=sound108等）。
- 作弊碼 hidden test/gmax/1max/bmax/rmax/easy mode（用過不記高分）、
  demo觸發區近似+game over 5秒重開、訊息佇列。
殘留近似：坡道/上層牆以導引力近似有向邊、音效duration停留時間、
燈號閃爍相位、demo觸發區、逐像素z遮擋未做。

【Step5】音效修復 + 遊玩問題修正
- 音效/音樂改 base64 內嵌（assets_data.js），本地 file:// 開啟也能播
  （之前 fetch 被瀏覽器擋，完全無聲）。
- 球卡在擋板 pivot 頂永久卡死：stuck 1.2 秒救援、重複卡住移回中央。
- Kickback 踢出被自己閘門擋回：閘門延遲 0.6 秒啟用，踢出速 42。
- 擋板射門加強（boost 係數與 surfDot），可打到坡道區。
- Solo target 組無法完成 bug（燃料補滿/kickback 重武裝/第4候選）。
- Demo 重開保持 demo、多人換人保存各自進度、FT 多球旗標清理。
- Skill shot tripwire 只計上行、蟲洞捕捉放寬、黑洞力場放寬、
  重力井高速不捕捉、坡道入口近距離判定。
- Reflex 窗口不自我重開、redeploy 上限、作弊碼只在待發/結束/暫停輸入、
  改鍵捕捉隔離、燈號 lite19/20 與倍率燈、音效重複播放修正。

【Step6】物理/規則/UI 深挖修正（audit_step6_*.md）
- 擋板錯面 boost 把球向下打：係數回原版0.9、刪下限、只正面、
  每子步最多一次 boost、靜止彈性0.75、cradle 持球不被救援踢走。
- 坡道/上層導引力減弱並加 cap、mask洩漏防護。
- Reflex 窗口由 ramp hole 釋放/超空間結束重開（原版時序）。
- Tilt 後 replay 清除、tilt 下蟲洞不給 replay、FT 鎖定球釋放、
  作弊碼空白不發射、弱發射 redeploy 續期、a_targ22 每次給分。
- 手機蓄力鈕只在待發時顯示（不再遮右擋板）、全螢幕 dvh、
  goal/lite110 燈閃爍、中央柱到期閃爍、音效 master gain+壓縮。
- 規則情境測試 149 項全 PASS（17使命可完成、多人/FT/作弊/高分）。
殘留：有向邊牆與坡道面片邊物理未移植（雙側膠囊+導引近似）、
球 z 遮擋、skill 蓄力檔位仍偏確定。

【Step7】重力手感修正（audit_step7_*.md）
證據：g=25*sin(0.5)=11.986、阻力0.2 與原版 TTableLayer 一致，不調。
真因是球速被碰撞吃掉，看起來像重力太強：
- Step6 boostedThisStep 未重置，擋板 boost 每顆球只生效一次（已修）。
- 擋板 boost 後重複命中扣速（原版 already_hit 抑制）：同子步與
  boost 後 8 子步只推出不扣速。cradle 射門中位 minY 3.67。
- 坡道/上層/超空間導引力與重力同級：刪 ay 導引、ax cap6。
- dt clamp 0.033、慢球 TimeDelta 0.01 截斷（原版 pb.cpp）。
- 黑洞力場半徑 1.0→0.65、cradle 卡球最長 4 秒救援。

【Step8】逐檔核對開源專案（audit_step8_*.md，四路共約194項）
本版修高優先批：skill shot 差一格、lite16 無限重領、drain 跨球殘留、
牆音效 ev.speed 欄位錯誤永遠不響、弱碰撞計分門檻、solo target 重打
給分計使命、popup 組完成顆重複計分、sink tilt 直接掉球、v_sink7 啟用、
kickback 窗口0.1s/55/tilt仍踢、redeploy 不過期、燃料 ready 不耗、
暫停停音樂、旗幟雙向、ramp 雙觸發守衛、分數不補零。
規則測試 5 項舊預期與原版不符（稽核標†），依原版修正後該5項預期失效。
殘留架構級：有向偏移邊、flipper 反旋掃掠、燈四層狀態機、zmap 遮擋、
文字框雙佇列、FT 整組、demo 五邊觸發——見 audit_step8 報告優先序。

【Step9】燈號不亮/永遠同狀態修正
- trek 跑馬燈改全程輪轉（原只待發/結算）。
- 待發/結算/結束燈光秀：全燈組跑馬+中央圓圈逐顆點亮。
- right_target_lights 實為旗幟/頭獎/獎分/held 燈，移除錯誤 target 映射；
  top_target 為倍率燈同理。
- 補 lite195/196 kickback、lite55/56 選定/進行使命、蟲洞箭頭全組亮。
- 燈亮時加光暈，亮暗差異更明顯。

【Step10】音效轉 MP3
原 WAV 為 8-bit/11025Hz，轉換：soxr 升頻 44100、低通 5.2kHz 去量化
高頻噪、高通 60Hz、動態正規化、MP3 96kbps 內嵌（assets/sounds_mp3/）。

【Step11】背景音樂轉 MP3（音效還原原版 WAV）
PINBALL.MID 以音色合成渲染（合成貝斯/吉他撥弦/顫音琴/鼓組+立體聲）
轉 MP3 96kbps（assets/music.mp3，約8.8分鐘循環），取代即時 oscillator 合成。

【Step12】逐裝置實測修正（audit_step12_devices_*.md）
- tiltMeter 初值 -2 永不 tilt → 0。
- v_sink7 逃生槽誤當蟲洞計分 → 只捕捉吐出。
- bumper 物理鎖 0.1s、booster 全亮雙份 5000、rebound 無冷卻/lite84-85 0.1s。
- 中央柱 55+5 警告、rollover 頂線 toggle、trip tilt 擋、燃料0格不閃。
- lite26/38/39/40 補來源、分數不補零落實。
實測 PASS 主體：bumper/target/rollover 計分、sink 三色、黑洞/超空間/
重力井、坡道、drain 分支、139燈可亮134顆。
殘留：rollover 方向性、kick2 幾何、ramp 入口成功率、燈狀態機、音效表。

【Step13】碰撞有向邊 + 動畫補齊
- 牆/目標/彈回/閘門改原版有向偏移邊：沿 PerpendicularC=(dy,-dx)
  偏移球半徑、只迎面命中（maths ray_intersect_line），凸角加圓；
  坡道層 mask2/4 牆壁恢復碰撞（雙側膠囊時代被移除）。
- 動畫：rebound 命中才顯示0.1s、中央柱最後5秒閃爍、
  蟲洞箭頭幀=3-顏色、燈光暈。
- demo 180秒有向邊下正常循環、無逃出。
殘留：flipper 反旋掃掠、燈狀態機、zmap、rollover 方向性。

【Step14】技能發射燈邏輯修正（control.cpp SkillShotGate1-6）
待發單燈 0.25s 向後輪轉；過 gate1 lite67 常亮；
trip1-5 各亮對應 lite68/69/131/132/133（原依序累亮錯誤）。
trek 頂弧燈：原版僅 feed 時 0.2s 追逐動畫、遊戲中熄滅，
Step9 全程跑馬為錯誤，已修正。

【Step15】四路對比修正（audit_step15_*.md）
- drain 後 jackpot/bonus 旗標永不關 → 結算清除。
- flashLight 真閃爍（900/901 相位 0.1/0.1）、score 右對齊。
- bumper 鎖欄位修正、disabled target 凸角圓不碰撞、
  有向邊 pen 不瞬移背面球。
- 暫停擋輸入、接受使命 ramp 不給分。
殘留：flipper 反旋、步進結構、燈狀態機、FT、demo 五邊、訊息佇列。

【Step16】flipper LineA/B 有向邊 + 設定持久化
擋板改正面/背面有向邊+pivot/tip 圓（TFlipperEdge 模型近似，
反旋掃掠仍為逐步檢查）；音效/音樂設定存 localStorage；
between 按 F2 不吃高分結算、高分取消不記錄。

【Step17】音效 8 聲道上限、衰減牆鐘計時（非只 playing）、
medal 30 秒退一顆（第三次後不再永久）。

【Step18】四路核對修正（audit_step18_*.md）
- bumper 鎖讀取、disabled 凸角圓、flipper mask、ball-ball 接近判定。
- 聲道同步佔位、flash 相位相對+可滅、刪自創燈光秀。
- 暫停/demo 輸入門控、設定標籤同步、高分預設名/31字。
- 接受 ramp 不給分（順序修正）、燃料航道不計 lane、
  medal cap3、extra 燈 55+5。

【Step19】使命 latch 脫鉤（Rescue/BlackHole 查當下狀態）、
Secret 顏色凍結、接受使命清 hazard 預亮。

【Step20】撞桌桌面位移：X/./↑ 時台面依方向偏移並衰減回正
（原版桌面移動模型），面板不動。

【Step21】撞針蓄力動畫：球隨蓄力下壓、彈簧幀位 round。

【Step22】頂部航道燈 lite8/9/10 接上（roll3/2/1 對應）。

【Step23】圖層遮擋近似：球 mask2/4 時右側槽道台面蓋球
（原版逐像素 zmap 未實作，此為區域遮擋近似）。

【Step24】rollover 球經過閃亮 0.35s。

【Step25】lane change：Z// 輪轉頂部航道燈位置。

【Step26】全裝置核對修正（audit_step26_*.md）
- lane change 雙組、航道燈雙重映射刪除、kickback 到期踢出。
- 異洞/超空間吐球重捕捉、tilt 30s 強制 drain、使命 ramp 不給分。
- cradle 射門 boost 下限、ramp 航道燈映射。

【Step27】全裝置核對修正（audit_step27_*.md）
- cradle 直接衝量、bumper 雙組衰減 timer 分開。
- fuel rollover 多顆同時觸發防護、ramp 航道 toggle。
- 重力井/hole/hyperspace tilt 行為。

【Step28】核對修正：bumper 升級音/滿級重置 timer、plunger 音 34、
重力井速度門檻移除、gate 燈左右、蟲洞箭頭單顆。

【Step29】核對修正：撞針按下音59、solo target 音、return lane 熄 bonus、sink 冷卻縮短、tiltAt 邊界。

【Step30】核對修正：targ22 音、bumper 降級音、kickback 過期不解除武裝。

【Step31】核對修正：sink 冷卻近乎移除。

【Step32】核對修正：中央柱 tilt disable。

【Step33】核對修正：popup target 恢復音效。

【Step34】核對修正：lastRampAt 初始化、sink 冷卻移除、info 佇列顯示起算、
頂部/燃料 rollover 只下行計分、popup 恢復音依 DAT、bumper 升級音 26。

【Step35】核對修正（audit_step34_a/d 殘留）：中央柱啟停音 28、flashGroup
只閃已亮燈、旗幟刪再觸發冷卻與音效節流且 tilt 不播、移除 lite26/38-40
自創亮燈（原為 Time Warp/FT 多球燈）。

【Step36】反編譯核對修正：lastRampAt 守衛改 ??（t=0 雙觸發）。

【Step37】全面反編譯核對修正（物理/規則/UI 三路稽核 vs
k4zmu2a/SpaceCadetPinball MIT 參考邏輯，邏輯重寫未複製程式碼）：
物理：flipper 刪 surf 下限與直接衝量、front/back 區分、刪 flipperCd
抑制（掃掠多次 boost）、omega 停止子步平均、contactDist 用命中點；
凸角圓補閉合頂點且保留 kind/boost；rayDirectedSeg 容差改距離單位；
t=0 重複命中停住不穿牆；分離中仍給 boost；bumper 鎖即時設定；
cooled 順序（弱命中不消耗冷卻）；kickback 加實體有向牆+方向觸發+
窗口統一；sink 只迎面捕捉+noCapture 守衛+鄰近半徑 0.4；tripwire
只計上行；ball-ball mask 檢查+位置分離；stuck 救援計時/方向/範圍；
portal 鄰近半徑縮小、sensor 用當前 mask；kickTimers/flagSpin/擋板
pressed 跨球重置；captured 在 between 延後吐出。
規則：使命目標 13-15 不跨使命洩漏、同顆不選下個使命；獵蟲接受
重置目標；危害目標只清自己那側；旗幟燈 lite19/20 與 lite61 分離
（宇宙災難/大漩渦階段6 2500/幀）；蟲洞機密清色、太空輻射/大漩渦
階段7 推進；坡道 5000 條件（使命進行中也給）；時間扭曲降級不亮
lite16；燃料初值 0（gate1 才設 11）、等值重置計時、redeploy 期間
續耗；crash pool 改全域共用；大獎序列移到 reflex 之後且放棄後
殘留；倍率滿級刷新 timer；solo 組 2 秒窗口重打重觸發；bumper
航道全亮 5 秒 flash 窗口不累積/lane change 被擋；redeploy/replay
不重武裝 skill shot；reflex25 碰撞當下起算；作弊碼原版窗口+
hidden test 除錯鍵（b/r/s）+toggle；easy 關 gate；tilt 清無限球、
lane change tilt 擋、ready 可撞桌；高分降冪提示/預設名 Player N。
UI/輸入：暫停放開 Space 不發射；demo Space 接手修復、demo 輸入
隔離；改鍵保留鍵/重複綁定驗證、捕捉隔離、改鍵暫停並於關閉恢復；
說明/高分 overlay 暫停與關閉恢復、Esc 關閉、overlay 開啟擋遊戲鍵；
失焦/切分頁停音樂清蓄力；Music.playing 競態；音效 8 聲道偷最舊、
關音效停現有聲、載入 promise 快取；缺失 6 音效以近似音替代+
console 警告；F5 音效/F6 音樂（原版）；高分表按鈕；FT/演示標籤
同步；觸控區 touch-action:none；損壞圖片守衛；data.js 缺失提示。
驗證：node --check、headless 回歸測試 7 項全過、demo 180 秒模擬
無逃逸、cradle/kickback/發射實測。
已知殘留：坡道/上層導引力近似、z-map 遮擋近似、lite192 無 bitmap
（DAT 本身缺）、FT 僅多球部分、缺失原版音效檔 6 個以替代音播出。

【Step38】背景音樂重做 + UI 小修：
- 音樂改為原版 PINBALL.MID 即時合成（WebAudio），不再播舊
  music.mp3（渲染音色錯誤、近單聲道、6.1MB 已移除）。
  聲道依原版：Synth Bass / Xylophone / Muted Guitar / Drums，
  音量、聲像、殘響取 MIDI CC7/CC10/CC91，MIDI 內嵌於
  assets_data.js（file:// 可播），無縫循環、暫停即停。
- lite192 以光點補齊 trek 跑馬燈（DAT 缺 bitmap）。
- 全螢幕改整個 wrap（含工具列）；滑鼠點台面左右半邊打擋板；
  暫停中按住的鍵恢復後補觸發；撞桌 shake 衰減改幀率無關；
  中央柱閃爍檢查修正；加 favicon。

【Step39】音效映射全面核對（解析 PINBALL.DAT 541 群組 +
反編譯 control/T*.cpp 逐一對照）：
- 確認 group->檔名映射正確；牆/post/tripwire/gate 原版無聲。
- 刪錯播：撞桌播開場曲、tilt 警告音、return lane、sink replay。
- Solo target 改依組別 control 音（fuel/mission/hazard 52/54/27，
  booster 組滿 50、fuel 組滿 36、medal/multiplier 組滿無聲），
  target22 改 56。
- 補缺失觸發：新局開場 18、feed 21、game over 19、高分 20、
  drain redeploy/replay 38+58、extra 58、一般/tilt 38、
  sink/kickout 吐出音、skill gate1 27、作弊升階 55。
- 使命完成 25/55 二選一、外道 37/39 二選一。
- Hyperspace/ramp flag 組合音（33/32/31/35），grand 40+44+53。
- 缺檔替代調整：lock->sound29、mission target->sound49D、
  drain 再射->sound28。sound37 原版從未觸發。
- 未互動前音效不排隊，避免解鎖瞬間爆音。

【Step40】FT 模式補完 + 燈號修正 + 物理手感：
- FT：jackpot 上限 10M/起始 500k、hyperspace 第2級加倍不領獎、
  使命完成加 jackpot 全額、接受獎固定 100k、lane 已亮不熄滅、
  locked 計數跨球保留、多球從三個 sink 吐出、grand 啟多球、
  多球燈 lite38-40、FT 開關清理 lock。
- 物理：sink 無色/對色改同洞斜射吐出（原版）、cradle 可無限持球、
  stuck 逐球溫和衝量、弱發射不重置 skill/redeploy、drain 門檻
  14.14、flipper 端點/掃掠背面不 boost、demo 左右獨立計時、
  nudge 共用計時。
- 燈號：medal 燈改等級燈、lite55/56/198 語意修正、goal 燈改
  使命進行中指示查表、wormhole 整組亮、kickback 輔助燈只閃5秒、
  tilt 燈閃爍、solo 燈窗口閃爍、trek between 不追逐、移除待機跑馬。
- 訊息：medal 改嘉獎文字、刪自創 bumper/lane 訊息、蟲洞訊息條件。
- Occlusion 遮罩只套 mask4 球。

【Step41】使命核對 + hole 捕捉 + 細節：
- 17 使命階段/次數/獎勵全數核對正確；修 Cosmic/Maelstrom
  stage6 期間 booster 組滿 jackpot 鏈被吃、Rescue 熄 flag 燈/計分、
  tilt 期間使命事件不全擋。
- ramp_hole/black hole 捕捉半徑改回原版值（0.0326/0.0825），
  上層導引加強配合，實測可進洞。
- FT 接受使命重啟音樂（Track2 時機近似）；作弊 quote/credits；
  rank progress>=14 追逐燈；oneway 反向碰撞音。

【Step42】設定與體驗：
- 說明畫面（F1）加音效/音樂音量滑桿，設定持久化。
- 高分表加清除紀錄按鈕。

【Step43】坡道 facet 力改進：
- facet 選擇改點在三角形內優先（原版 TRamp 方式），
  中心線導引阻尼減弱。demo 6 局平均分提升、無逃逸。
  （曾移除力場範圍造成逃逸，已恢復。）

【Step44】卡球修復（使用者截圖：坡道出口附近卡住）：
- 新增位置式卡球偵測：活球在 0.6 半徑內停留超過 3 秒
  （含小範圍抖動、速度不低的楔住），朝桌面中心推出；
  多次無效重新 feed。cradle/plunger 區不處理。

【Step45】原版 z-map 圖層遮擋：
- 從 PINBALL.DAT 抽出 table z-map（365x470）與 299 個
  sprite z-map，依原版 paint_flat 規則逐像素判斷：
  球深度 (dist-19.5013)*4303.97 >= 場景 z 的像素不畫。
- z-map 在 DAT 中為上下翻轉儲存，已翻正（數值驗證：
  空曠處球 100% 可見、紫色坡道下 24%、坡道上 100%）。
- 移除舊的區域遮擋近似。裝置（坡道/門/緩衝器/旗幟等）
  現在正確蓋住球。

【Step46】修正球看不見：
- sprite z-map 值域與球深度不相容會全蓋球，停用，
  只用桌面 z-map 遮擋。
- 球圖改 base64 內嵌（file:// 外部圖污染畫布，
  getImageData 丟例外），並加容錯 fallback。

【Step47】重力手感：
- 查證原版：DAT table 305 (25,0.5,π/2) -> 重力
  25*sin(0.5)=11.986，阻力 701=0.2，與原實作一致。
- 預設重力倍率 1.25 加重手感，說明畫面可調 0.8-1.8
  （1.0=原版），設定持久化。
- dt 上限 0.033->0.05，掉幀不再慢動作。

【Step48】右鍵鎖定 + 原版核對：
- 鎖定右鍵選單；滑鼠左鍵=左擋板、右鍵=右擋板。
- 撞桌衝量修正為原版 (±2,+1)/(0,+1)（原為一半）。
- FT 撞針 MaxPullback=50、蓄力 31.25/s（TPlunger.cpp）。

【Step49】全方位反編譯核對修正：
- 左擋板線段命中正面判定修正（原左擋板打落下球幾乎沒力）。
- 外框 table 材質改原版預設 0.95/0.6。
- 演示模式不可接手、不跳高分表。
- 音樂切換/恢復暫停立即播放；暫停停所有音效。
- TILT 全燈熄滅（只閃 lite77）。
- 滑鼠中鍵=撞針、側鍵=撞桌。
- bmax 只救一次；tilt 時 kickout 不完成使命。
- FT Time Warp 不加 jackpot pool。
- 大獎 medal 直接滿級、旗幟分恢復 2500。
- bonus/jackpot 旗標不隨球清除（原版 quirk）。

【Step50】核對修正第二批：
- Bumper boost 鎖定期間不延長；鎖定計時改用遊戲時間
  （多球時不再縮短）。
- 軍銜名改原版繁中（海軍中尉/中校/一級上將等），
  接近升階動畫門檻 >=13。
- Kickout 再捕捉免疫 0.8s -> 原版 0.05s。
- F9 隱藏/顯示工具列。
- quote/credits 限 FT 且不算作弊；作弊緩衝接受 Tab。
- Game Over 3 秒後才進高分判定。

【Step51】核對修正第三批：
- 球-球碰撞改 swept 相對運動檢查，高速對撞不互穿。
- Kickback 閘門踢出後 +0.1s 關（原 +0.6），
  踢出切向保留 0.7（原 0.3）。
- 新局燈光秀（0.2s 隨機燈 2.5s）、
  Game Over 隨機燈光動畫（1.4s）。

【Step52】核對修正第四批：
- 坡道 portal 方向性：入口須上行、出口須下行，
  擦過/逆向不再誤切 mask 或誤觸發計分。
- 燃料警告/補充訊息只在使命進行中顯示。

【Step53】Kickout 捕捉時間依音效長度（原版 Play() 計時）：
- 超空間依等級/組合音長 0.77-3.06s（原固定1.2s），
  重力井 2.39s（原1.0s），大獎序列依序播完才吐，
  FT grand 多球 sink 0.93s（原2.0s）。
- reflex25 窗口吐出後仍有完整 5 秒。

【Step54】修音效消失：暫停靜音（master gain=0）可能卡住
不恢復，改為每次 ensureAudio/新局強制恢復主音量
（暫停中除外）。

【Step55】反編譯證據修正：
- 宇宙災難進 Part Two 熄 flag 燈（control.cpp:3188）。
- 機密使命接受保留蟲洞目的地（control.cpp:4125）。
- 作弊模式（hidden test/easy mode）跨局保留（pb.cpp:38）。
- Sink 吐球 spawn 被佔據時延 0.5s（TSink.cpp:77）。

【Step56】反編譯證據修正：
- FT 鎖球 relaunch 不重置技能燈（control.cpp:1087）。
- 科學接受只重啟 popup1-9、保留燃料目標燈；
  獵蟲接受熄 solo 燈（control.cpp:3088,3995）。
- 掉球清除航道/solo 閃爍計時殘留（control.cpp:2823）。

【Step57】漏球修正（EXE 反編譯證據 TFlipperEdge.cpp）：
- 移除自創 boost 一次抑制：原版每次碰撞都 boost，
  擋板掃過球時多次接觸都給力，不再打到卻漏掉。
- boost 用固定 MoveSpeed（travel/0.08），
  不用最後一步縮小的 omega（TFlipperEdge.cpp:170）。
- 探針 216 組落點/速度/時機：漏球 46->42，
  剩下多為中央間隙與尖端外合法漏球。

【Step58】反編譯證據修正：
- 加分球訊息 2s（原 3.5s）。
- 音樂新局開始（原只在發射）。
- 補手把輸入：LB/RB 擋板、A 撞針、方向鍵推撞、
  Start 暫停（原版支援手把）。

【Step59】反編譯證據修正：
- 暫停清訊息並顯示暫停、恢復顯示 5s（pb.cpp）。
- 清除高分紀錄需確認（原版對話框）。

【Step60】球逃出桌面根因修正：40 種子探針證實逃逸全在
mask2 坡道層（右側 x>8、頂部 y<-14），加邊界守衛
切回 mask1 並反彈，不再飛出桌面。

【Step61】反編譯證據修正：
- 燃料耗盡使命進行中底燈閃爍（原全熄）。
- TILT 燃料歸零（bargraph Reset）。

【Step62】太空輻射危害組僅首次完成推進蟲洞顏色
（原重複完成也推進）。

【Step63】燈號閃爍邏輯修正（TLight.cpp + DAT 900/901）：
每顆燈有自己的滅/亮時長，之前全域 0.1/0.1。
特殊燈：lite77(TILT) 0.2/0.8 慢閃、lite84/85 同、
lite29/30 0.1/0.4、lite5/6/7 0.1/0.2、lite62 0.2/0.2。
flashLights 與到期閃爍改用每燈週期。

【Step64】燈號閃爍第二輪（TLight.cpp/TLightGroup.cpp/control.cpp 證據）：
- 相位模型：原版 flasher 先翻轉再計時，底層亮先滅900、底層滅先亮901，
  相位錨定呼叫時刻；重觸發只延長不重置相位。tilt/extra/center/redeploy/
  kickback副燈/reflex54 改事件錨點。
- 使命 goal 燈對照表依 (state,stage) 重寫：獵蟲/援助/衛星/偵察/末日/
  宇宙災難/機密原本整組錯位，彗星/黑洞/外星人/輻射/時間扭曲/大漩渦
  改逐 stage 換燈；週期 t*3(0.333s) 改原版 0.1/0.1 無限閃。
- 選定指示：已選定 lite317、未選定有燃料 lite319、燃料空 lite318 三選一閃。
- 原版會閃我們常亮/全滅補齊：航道組滿整組閃5s後滅、solo逐顆閃2s、
  kickback主燈 lite30/29 閃5s、重力井 lite62 無限閃0.2/0.2、等級新亮那顆
  閃2s（超空間/嘉獎/倍率/軍銜進度）、升階 outer整組閃5s+新rank燈閃5s、
  lite56選定閃2s、技能結算 FlashWhenOn 閃1s後滅、蟲洞只閃洞燈+箭頭各一顆2s。
- 刪掉原版沒有的：使命完成閃、燃料0底燈閃；lite110 僅未亮時閃。
- 技能燈輪轉方向改索引+1（首格 lite68）；軍銜接近升階改圖案0.08s旋轉；
  使命進行中 outer 進度圖案0.08s旋轉；多球 lite38/39/40 三顆同時閃；
  新局燈光秀改開場音長5.0s；reflex25 一般自碰撞起5s（flag組合才 duration+5）；
  flashLights 掉球清除不跨球殘留。

【Step64】燈光秀/GameOver 動畫亮燈比例 30%
（TLightGroup.cpp rand()%100>70，原 33%）。

【Step65】補齊缺失音效（Full Tilt CADET/SOUND 來源）：
- SOUND52.WAV 真檔補上（使命目標無使命時），移除替代音。
- FT 音樂 TABA1/TABA2 MIDI 補上：FT 模式播 TABA1、
  接受使命切 TABA2（TABA3 與 TABA2 同檔）。
- 其餘缺檔 SOUND2/37/44/59/62 FT 版也沒有，維持替代。

【Step66】外道 rollover（紅框 lite17/18 位置）觸發修正：
球心擦過感應區邊緣時以球半徑判定命中，
經過外道燈會亮起閃爍並計分，不再漏觸發。

【Step67】集滿閃爍查證修正：solo 四組（燃料/使命/左危害/
右危害）組滿時整組燈閃 2s 後滅（control.cpp:1998/2042/
2073/2109 ThenStayOff），之前只有逐顆閃。
其餘集滿閃（航道5s、升階5s、kickback5s、等級2s、
蟲洞2s、技能1s）對照正確。

【Step68】球從頂部飛出修正：全圖層邊界守衛
（y<-13.8 或 |x|>8.2 時拉回並反彈），
高速穿頂牆不再飛出桌面。

【Step69】C++逐項核對修正：撞針輕點 boost>=1
（TPlunger.cpp:35 按下立即+1）；擋板背面彈性衰減
加 r>0.614 門檻（TFlipperEdge.cpp:188）。
計分/計時/使命獎勵全對照無差異。

【Step70】燈號/音效/輸入核對修正：手把輪詢移出 frame
（每幀累積 interval bug）；kickback 計時踢出音被註解吞掉；
extra ball drain 只播58；grand 三聲同幀；技能 count=0
不播不計；tilt/暫停擋板不播音；flash 重觸發重置到期。

【Step71】使命/渲染核對修正：grand 訊息註解吞碼；
Science/Bug Hunt 接受清除 popup 已亮狀態（預打目標
使命期間重打可計數）；Comet/Radiation 接受清除
soloClearAt 殘留計時。

【Step72】FT/多人核對修正：demo 開場/結束音照播；
高分音只播一次；hidden<Tab>test 切換作弊；
FT 坡道洞捕捉時間 0（THole.cpp:83）。

【Step73】燈號/音效/作弊核對修正：外道通過 kickback
主燈+輔助燈無限閃 (control.cpp:1555)；燈光秀改
TurnOnTimed 重疊熄滅、GameOver 30% toggle
(TLightGroup.cpp:145)；goal/選定/lite62/多球燈相位
錨定進入時刻；booster 組滿抑制時不播音
(control.cpp:1902)；bumper 升降級每顆各播一次；
撞針非FT隨時按/放播59/34 (TPlunger.cpp:68)；
作弊 buffer 每鍵都進 (pb.cpp:586)、hidden test
子鍵補 h/i/j、b 查佔據、s 乘倍率。

【Step73】推撞/排水核對修正：推撞衝量減半
（nudge.cpp:64 _nudge乘0.5，之前2倍）；redeploy/
replay 音同幀；墜毀訊息2s；排水殺 bonus/jackpot
計時器、旗標無限期續存（原版quirk）。

【Step74】oneway/gate/blocker/flag 核對修正：
中央柱最後5秒柱體圖不閃（只閃 lite1）；
easy mode lite1 常亮。球-球/坡道架構近似已知。

【Step75】緊急修復：frame() 漏了 requestAnimationFrame(frame)
（Step70 移出手把 interval 時誤刪），畫面只畫一幀就卡住。

【Step76】瀏覽器端卡住修復：手把方向鍵撞桌傳字串使
球速 NaN；frame 先排下一幀、例外不凍結；
失焦清 _plungerHeld/keysDown，撞針不失效。

【Step77】手機版操作：左/右半邊觸控擋板（多點觸控）、
右下大顆撞針鈕（96px）、左/右/下撞桌鈕、
工具列加大觸控區。桌面版不顯示手機按鈕。

【Step78】高分輸入名字改頁面內輸入框（不彈 prompt
對話框），Enter 確定、可跳過；清除高分也不彈 confirm。

【Step79】手機版改版：工具列單列橫向捲動、桌面滿寬、
控制鈕移到底部拇指區（左擋板/撞桌/▲/撞桌/右擋板/
蓄力發射），不再遮住桌面；點桌面左右半邊仍可打擋板。

【Step80】手機版工具列縮成漢堡按鈕 ☰，點開展開。

【Step81】手機版上下排：彈珠台在上（滿寬），
右側資訊（分數/訊息）在下。

【Step83】手機版判定加螢幕寬度<=700px，
桌面模式瀏覽器也套用手機版面。

【Step84】手機版判定放寬至900px，資訊列標示版號。

【Step85】手機版即時偵測寬度，縮放視窗即切換版面。

【Step86】手機畫布比例修正，控制鈕不被擠出畫面。

【Step87】手機控制鈕不重疊（清除舊絕對定位）。

【Step88】手機資訊列固定高度，行數變化不跳動。

【Step90】手機資訊列數字 LED 風格（紫色發光等寬字）。

【Step91】邏輯核對修正：技能發射0trip得15,000；
坡道反射獎分無條件給予。

【Step92】資訊列內距加大，文字不碰邊；LED 更接近原版。

【Step93】球被坡道完全遮擋時半透明顯示，不再消失。

【Step94】切換視窗/版面失焦後音樂自動恢復。

【Step95】剩餘邏輯修正：燃料警告含已選定、選定指示
燃料0閃lite318、lite61只看flagUp、kickback外道不重置
相位、trek燈含state4與外星人第一階段。

【Step96】軍銜進度所有新亮燈閃2s；完成使命不清 flagLights。

【Step97】修註解吞碼：FT多球鎖定球eject、extra ball音效；
滿階進度滿格閃outer。

【Step98】坡道使命進行中給5,000（TimeWarp二階段除外）；
Booster抑制只限宇宙災難第一階段。

【Step99】接受使命獎分門檻修正；撞桌連點不被吞；
between/gameover 不觸發 TILT。

【Step100】黑洞引擎衰減切回階段；FT撞針蓄力圖滿格。

【Step101】lite130看grandArmed；倍率滿階組滿顯示訊息。

【Step102】Bumper升級/降級音只播1次；黑洞捕捉/吐出音時機。

【Step103】使命目標音效；發射boost不截斷；F2 between可用。

【Step104】FT模式跨新局保留（pb.cpp:38全域、TPinballTable.cpp:459-464
每局jackpotPool至少500,000）；demo重開改8秒（EndGame 3秒+TDemo 5秒）、
演示按鈕可切換關閉回待機（pb.cpp:243-256）；M/S便利鍵加作弊序列後綴
防誤觸（bm/gm/rm/1m、eas）；Easy mode kickback閘門永開可反覆踢、
lite29/30保持亮（control.cpp:1000-1007、1265-1303）。

【Step105】FT鎖滿另兩球2秒吐出。

【Step106】Solo組滿窗內重打延長；燃料警告無條件；
TILT旗幟不推進蟲洞。

【Step107】旗幟階段結束熄燈計分；最後5秒閃燈相位先滅。
