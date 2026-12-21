3D 彈珠台 — 太空軍校生（Space Cadet）HTML 重製 Step108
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
- 機密使命接受保留蟲洞目的地（control.cpp:4125）。【Step108 更正：此宣稱錯誤，接受時清 wormholeColor，見 Step108】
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
  接受使命切 TABA2（TABA3 暫以 TABA2 同檔替代，未驗證推定，見 Step111）。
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

【Step108】開源反編譯（SpaceCadetPinball，lrusso 網頁版引擎）稽核修正
證據（decomp 檔案:行號）：
- 物理：FT 多球撞針蓄力/發射道活球直接射出（TPlunger.cpp:69-76,124-137）；
  tilt 球壓撞針全力 boost、ready 觸發 tilt 自動彈出（TPlunger.cpp:49-55）；
  kickback tilt 接觸即踢、0.7s 後 hot 持續到踢出、兩路徑 vx*=0.7
  （TKickback.cpp:38-42,56-72）；旗幟方向依穿越法線、多鏈並行、drain 不清鏈、
  間隔衰減後 1/speed（TFlagSpinner.cpp:24-37,68-111）；rollover 進/出 toggle、
  離開 0.1s 重武裝、無方向過濾（TRollover.cpp:38-61）；kickout 佔據 pass-through、
  吐出停用 0.05s、重力井 tilt 清 gravityOn（TKickout.cpp:75-78,98-169）；
  flipper 固定 MoveSpeed（extend travel/0.04、retract travel/0.08）且不查 tilt
  （TFlipperEdge.cpp:57-64,169,254-259）；滑鼠側鍵登記/釋放、中鍵 leave 放開撞針。
- 規則：jackpot/bonus 燈（Lit）與累積旗標（On）分離，drain/return lane 只清 Lit、
  多人真換人清 On（control.cpp:1595,1848-1920,2846-2848；TPinballTable.cpp:551-552）；
  redeploy spawn 武裝、gate1 非 tilt 一律 +10s（control.cpp:2198-2213,2748-2762）；
  FT 多球逐顆 drain 依 unlimited→redeploy→replay 立即補球（control.cpp:2735-2777）；
  使命選定 missionBits 獨立、==7 選第4候選（control.cpp:2012-2040,4198-4201）；
  acceptAward 6-14=20k（control.cpp:809-828）；接受機密使命清 wormholeColor
  （control.cpp:4121-4148；更正 Step55「保留目的地」宣稱）；bmax drain 不清除、
  sink3 立即補球、tilt/一般 feed 才清除（control.cpp:2601,2735-2739,2906）；
  燃料計時 ready/between 亦遞減（TLightBargraph.cpp:36-52）；Time Warp 第二階段
  坡道不給 5000（control.cpp:1369-1410）；FT 完成使命那擊先計裝置分/組效果後
  missionEvent（control.cpp:892-901,1143-1165）；tilt 清 gravityOn；
  hyperspace someFlag（lite25/26/130）與 reflex25 時長（control.cpp:2507-2589）；
  FT 多人 jackpotPool 只玩家1 500k（TPinballTable.cpp:434,463）；
  主動清 lit 同步刪 soloClearAt。
- 流程/輸入/燈號/音效：暫停/TILT 訊息佇列先清（pb.cpp:486-520）；
  demo 擋玩家 releaseCharge（pb.cpp:533,578）；feed 等待（新局燈光秀約5s+0.96s、
  drain 後 1.82+0.96s，F2 跳過燈光秀）（TPinballTable.cpp:382-456,687-692；
  TPlunger.cpp:95-97）；FT 鎖球 2s 後滿 charge 自動發射（control.cpp:1071-1089）；
  GameOver 3s 遊戲時間排程、窗口內新局先同步高分（TPinballTable.cpp:382-388,557-562）；
  hidden 子鍵 ready/between 可用（pb.cpp:578,618-652）；作弊 prefix guard 豁免
  hidden 子鍵與改綁動作鍵；overlay 擋觸控/手把/工具列暫停、onClose 串接不遺失、
  remapHandler 清除、高分 Esc/關閉續跑不孤兒化；手把斷線釋放並遍歷所有手把；
  flashLight 取消機制（TLight.cpp:212-215）；Music 軌道切換（新局 Track1 重啟、
  FT 接受使命 Track2、FT 多球 Track3、使命結束/gameover/tilt/replay Track1 同軌不重啟）；
  輸入來源 refcount；touchZone 不吃滑鼠；GameOver 燈光秀每步直接設 29% 亮
  （TLightGroup.cpp:145-160）；lite200 ready 亦亮、燃料條 gate1 前全亮、trek 狀態旗標。
- 低項/程式 bug：demo 關閉重置、暫停放開清 charge、改鍵保留 Tab/F9 與載入查重複、
  GameOver 窗口作弊 buffer、多人高分重算、select/input 聚焦檢查移最前、
  最後5秒閃爍先亮、燃料 index0 底格閃爍、蟲洞箭頭閃爍顏色、暫停 audio suspend、
  燃料航道「船舶重新加油」訊息、MIDI program/CC7/10/91 解析與依 program 選音色
  （TABA2 ch4/5/6 不再全木琴）；bumperLockUntil/world.now 新局清除；
  手機資訊列高度不裁切、版號 Step108、內容未變不重寫、發射鈕 visibility 保留版面。
推定（無直接證據，標明）：
- 重力井彈出方向：405 ThrowBallAngleMult=0、angle always 0（maths.cpp RotateVector
  註明）為證據；但 data.js 未含 kicker 404 向量，固定方向取正上 (0,-1)*45 為推定。
- 燃料 index0 底格閃爍相位、trek 於接受重返訓練/外星人時啟動、FT 多球補球位置
  （發射道）與 replay 後 redeploy 武裝時長，為依稽核敘述之實作推定。
- 未做瀏覽器實機驗證；以 headless harness（stub DOM/canvas/audio、window/global
  分離、依 index.html 順序載入）跑 demo 120 秒模擬 + 針對性回歸 111 項全過。

【Step109】原版 XP 包核對 + 兩批邏輯修正
原版核對結論（證據）：
- XP.exe 為 WinRAR SFX，解出 PINBALL.DAT 共 541 groups，
  以此核對 DAT 參數與資源引用。
- 重力井 kicker509：boost 45、403=5（±5%）、404=(0,-1,0)、
  405=1.256637。throw_ball 以 angle=(1-2r)*405 隨機角 ±1.256637
  旋轉吐出向量；RotateVector 原版 bug 用更新後 X 算 Y，
  對 (0,-1) 得 (sinθ, sin²θ−cosθ)*45±5%，vy 可為正。
  Step108「固定正上吐出」為誤判，已改回隨機角+bug 公式。
- KICKERS[99]：DAT 401=5、402=4，boost 為 4（原 15 為誤），已修正。
- 缺音效 2/37/44/52/59/62：原版 XP 包本身就沒有這些檔
  （DAT 有引用但缺檔），原版即為靜音；現行 fallback 替代音
  與已補的 sound52 保留，屬刻意偏離原版（有聲優於靜音）。
- 原版另有 19 個 WAV 無任何引用，不播放，維持不播。
- PINBALL2.MID 是點陣字型資料，不是音樂，不當音樂軌使用。
- EXE 內字串為簡中版；軍銜/使命命名保留現行繁中用詞，
  不改回簡中。
- 現行 WAV 41 檔與 PINBALL.MID 的 hash 與原版一致，
  資源未損壞、未被改寫。
跳過項：
- sprite z-map 無資料來源，球被遮擋時保留半透明 fallback，
  不臆造深度資料。
- 多餘檔案不刪除（備份註明：保留備查，需要時再清理）。
第一批修正（物理/感測器，對照反編譯與 DAT）：
- 重力井吐出改回 405 隨機角 + RotateVector bug 公式（見上）。
- 旗幟改 per-flag 共享單一狀態（speed/dir/frame），
  下行 dir=-1、上行 dir=+1（與 Step108 相反），
  同幀重複碰撞去重、不再多鏈並行。
- rollover 改邊橫越制：只由進/出邊橫越驅動 toggle，
  傳送入區/區內停留不計分，離開後 0.1s 重新武裝，
  多球共享同一 flag；sprite 顯示反轉（一般 rollover
  區內隱藏、a_roll9 區內顯示+出區 0.15s 尾巴）。
- 撞針輸入改來源 refcount：多來源（鍵盤/觸控/滑鼠/手把）
  任一按住即 held，全部放開才 release，重複來源不重觸發；
  滑鼠中鍵 leave 只釋放 mouse 來源。
- FT multiball 補球改 live 由撞針自動全力射出，
  不再塞 plunger 狀態；補球後 drain 一顆仍維持多球，
  剩 1 顆才結束 multiball。
第二批修正（訊息/燈號/音效/入口）：
- 雙文字框：info/mission 各獨立 FIFO 無上限，入列即定到期，
  輪到顯示時逾期 >2s 跳過、逾期 ≤2s 顯示 max(剩餘,0.25s)，
  去重只比最後一則並刷新；mission 框到期重顯常駐階段指示。
- 永久訊息（-1）：單獨顯示時新訊息先清全佇列；
  佇列中排在定時訊息後面的永久訊息被跳過。
  玩家/遊戲結束/暫停/TILT/重新部署等改永久顯示。
- 階段指示：常駐指示依使命階段切換（接受後、階段推進、
  燃料不足、等待部署、選定未接受等），missionMsg 與
  currentMission() 同步。
- 燈號：lite110 僅蟲洞由關轉開時 ThenStayOn 閃 3s 後常亮，
  已開時重打不重閃，sink 時取消 flash；
  trek 已跑不重錨，redeploy/replay/FT 鎖球 feed 不重啟 trek。
  收尾 harness 另抓到 spawn 時 resetBallState 清掉
  scheduleFeed 啟動的 trek，已修（trek 由 drain/oneway4 停止）。
- 坡道選音依 flag：reflex=33、TimeWarp2=31、
  已選定使命=35、無 flag=41；無 flag 才給坡道 5000 分。
- overlay 擋入口：canvas、觸控區、觸控列按鈕、工具列按鈕、
  玩家數選單、手把邊緣觸發在 overlay 開啟時一律不作用。
推定（無直接證據，標明）：
- 缺音效 fallback 對應與 sound52 補檔為偏離原版的選擇，
  非原版行為（原版靜音）。
- sprite 半透明遮擋 fallback 為推定呈現，非原版 z-map。
- 驗證：headless harness_step109（stub DOM/canvas/audio，
  依 index.html 順序載入）demo 120 秒模擬無 NaN/例外，
  全套 216 項斷言全過（含第二批 targeted 70+ 項：
  雙框佇列、永久訊息、階段指示、lite110/trek 不重啟、
  坡道選音、rollover sprite 反轉狀態、overlay 擋入口、
  撞針 refcount）；Playwright Chromium 截圖目視確認台面/
  面板/訊息框正常。未做真機（手機觸控、實體手把）與
  長時間實玩驗證。

【Step110】第三輪稽核修正（對照 decomp SpaceCadetPinball 與原版 XP 包 PINBALL.DAT）
證據（decomp 檔案:行號 / DAT 原始欄位）：
- 音樂軌道：FT Track1=TABA1、Track2=TABA2、Track3=TABA3（暫以 TABA2 同檔替代，未驗證推定）、
  非 FT Track1=PINBALL（midi.cpp:73-87）；loadedTrack 鍵含 ftMode。
  音樂 bus 直連 destination 不經 masterGain，音量獨立（midi.cpp:104-109）。
  MIDI 循環總長改 EOT、TABA2 ch3 預設 program 0。
- 失焦凍結：hasFocus 旗標凍結 update、清 nudges 反衝回正、停音效/音樂、
  退全螢幕；focus/visibility 音樂恢復統一 musicOn&&!paused
  （winmain.cpp:325,1007-1015）。dt 固定 120UPS accumulator、單幀最多補
  2 步、hitch 丟棄時間（winmain.cpp:441）、lastTs 模組變數。
- 撞桌桌面位移事件式 offset：左(+2,-1)/右(-2,-1)/底(0,-1)px、保持 0.4s
  或放開瞬間回正，移除衰減（nudge.cpp:38-62,82）。
- table 外牆 Boost 改回 15：DAT kicker99 為 401=5/402=4，但
  TTableLayer.cpp:72-73 硬編 Boost=15 覆寫 402（Step109 改 4 為誤判，更正）。
- GameOver 輸入門控以 EndGame（顯示後 3 秒）為界：此前仍 InGame 可作弊
  buffer；此後 Space/中鍵/手把 A/觸控不重開、擋板不動不播音不 lane
  change、作弊 buffer 不進（pb.cpp:572-578, TPinballTable.cpp:557-562）。
  between/feedwait 擋板維持可用。
- 高分流程：作弊/無人入榜不強制彈表（pb.cpp:695-721）；gameover 3 秒
  窗口按演示先同步結算；清除高分加確認（high_score.cpp:210-224）；
  demo 燈光秀期間 F2 退出 demo；高分表表頭名次/姓名/得分、永遠 5 列、
  Esc=跳過不保存、空名可存（high_score.cpp:145-200）。
  HIGH SCORE 時機：drain 只存資格旗標，gameOver clearMission 後顯示+播音，
  只擋 demo 不擋作弊（control.cpp:2716-2726, pb.cpp:735-744）。
- Waiting 三態：redeploy/replay 保留 awaitingDeploy 原值；一般 drain 清
  mission 框+awaitingDeploy=true；newGame 只清框、玩家訊息延燈光秀結束、
  等待部署延 spawn；oneway4 離開 Waiting 不被 skillArmed 擋；暫停恢復
  feedwait/between 不誤顯 Re-Fuel。Select 燃料：警告非 Waiting 就顯示
  （control.cpp:2323-2327）、耗盡非 active 切 Re-Fuel、燃料補滿 toggle
  呼叫 updateMissionMsg。
- 滿階進度滿格一律抑制完成訊息、僅 rank<8 顯示晉升播音
  （control.cpp:1170-1193 AddRankProgress）；TimeWarp sound55 只未滿格播、
  滿階 Forward 不顯示完成金額。Rescue 指示改
  ((flagUp&&!flagScoreOff)||flagLights)，不改 stage。
- GameOver 輪播改狀態機逐步即時讀表（control.cpp:3274-3360）、暫停恢復
  前進一項、demo 關閉清排程。quote/credits：FT 非 demo 閒置 60s 自動
  credits（pb.cpp:292-297）、任何 InputDown 清 low+重置閒置、
  clearMission(true) 只刪隊首連續 low（TTextBox.cpp:74-103）、作弊
  buffer 每鍵移入（control.cpp:902-906）。
- FT 大獎訊息多球插獎分保留與重力井之間（control.cpp:2521-2541）；
  蟲洞已開啟獨立 wormholeOpen 旗標（lite110, control.cpp:2120-2129），
  蟲洞箭頭 per-light 顏色僅 activeState===16。
- data.js 補原始欄位：每物件 iattrs（DAT ShortArray 原始值，如
  attack_bumpers [1027,372,380,388,396]、launch_bumpers
  [1027,405,413,421]，舊 pairs 拆對會遺失尾值）、tableObjects 全 541
  group 索引、info/mission textbox 1500 尺寸（165x44 / 165x88）；
  game.js textbox 寬/行數改讀 data（位置維持面板相對座標，見推定）。
- DAT 消費：v_sink7 吐出 ±5%（kicker343 403=5）；黑洞 a_kout3
  ejectSound=0（kicker513 無 406，捕捉 soft57）；a_targ4 soft53 /
  a_targ7 soft30 弱擊播 soft（304）；wall/post 音門檻用各物件 kicker401，
  projSpeed>Threshold 播 hard、>0.2 播 soft
  （TCollisionComponent.cpp:56-75）；s_onewy9/10 音改阻擋側播 63 無冷卻
  （TOneway.cpp:38-49）；408 捕捉 z 寫入 ball.z（a_kout2/3 z=0、
  ramp_hole 0.3258，吐出還原）；plunger spawn 由 601 點
  (-7.0209,10.0849) 落下至 11.675 餵球動畫（TPlunger.cpp:41,87）。
- 中低批次：TILT 排水時切 Track1（非 tilt 當下，control.cpp:2742-2746）、
  replay 排水不切 Track1；demo 五邊改有向橫越判定
  （TDemo.cpp:43-56,96-136, DAT demo 1400-1404/407）、demo 重開跳燈光秀
  約 0.96s 餵球+起蓄力音 59+訊息「演示/玩家 1」；高分鈕 demo disabled、
  between/feedwait 開高分暫停；音效 pending 同步佔位 token、
  stopAllSounds 取消 pending、逐音效音量全改 1；旗幟停轉幀保留；
  分數 >1e9 凍結顯示不回繞（score.cpp:126）；Exit Esc/手把 Back 確認、
  改鍵 hint 即時更新、M/S/F11 保留不可綁、滑鼠面板區有效、keyup
  preventDefault 防工具列 Space 誤觸；sound45 fallback 補上一致性。
- 說明文字：鎖球註明僅 FT、按鍵表由 KEYMAP 即時產生+補 F5/F6/F9、
  重力滑桿標預設 125、Full Tilt 標籤改「Full Tilt 模式」；About 段
  （Cinematronics / Maxis）；改鍵加預設還原鈕+code 顯示名對照
  （KeyZ→Z 等）；改鍵保留鍵訊息不污染 info 框；暫停/TILT 不雙重顯示
  （照原版僅 info 框）。
- 玩家數/F9 工具列顯示持久化（settings players/showMenu 還原），
  同值重選玩家數重開新局。
刻意偏離原版（標明）：
- 音樂預設仍開（原版 options.cpp:123-124 Music=false 預設關）；玩家可
  用 M/F6 關閉並持久化。
- 暫停按住處理保留現行防卡鍵（暫停放開清 charge、恢復補觸發按住鍵），
  與原版 single_step 行為不同，保留避免卡鍵。
- 缺音效 fallback（含 sound45）與 textbox 位置面板相對座標為呈現選擇，
  非原版行為（原版缺檔靜音、textbox 絕對座標 405,239/405,303）。
推定（無直接證據，標明）：
- demo 邊座標取自 DAT demo group 原始值；1404 offset -0.3 依
  TDemo.cpp:56 CollisionCompOffset。textbox 行數以高度/18px 換算。
跳過項：
- sprite z-map 補資料（無資料來源，保留半透明 fallback）、timer 每幀
  至多 2 個、physical code vs keysym（維持 e.code）。
驗證：node --check 通過；headless harness_step110（stub DOM/canvas/
audio，依 index.html 順序載入）demo 120 秒模擬無 NaN、全套 267 項
斷言全過（含 Step110 targeted 50+ 項）；harness_step109 僅 2 項
clear-low 舊斷言因語意更正而失效（已在 110 更新）。Playwright
Chromium 截圖目視確認燈光秀後與遊玩中畫面。未做真機（手機觸控、
實體手把、失焦/全螢幕實機）與長時間實玩驗證。


【Step111】第四輪稽核修正（對照 decomp SpaceCadetPinball 與原版 PINBALL.DAT）
證據（decomp/DAT 直接查證）：
- z-map 方案A：DAT 541 groups 中 Bitmap16bit 302 張，497/498 零表頭
  跳過（partman.cpp 明記），有效 300 張翻列（zdrv FlipZMapHorizontally
  列序交換）後 delta(列內 prev=0xFFFF zigzag)+plane-split+deflate
  base64 內嵌 assets_data.js（PINBALL_ZMAPS + 索引 g->[w,h,offset]），
  取代 PINBALL_TABLE_Z。抽取腳本 pinball-work/extract_zmaps.py
  round-trip 逐值相等、table g=107 段與舊 PINBALL_TABLE_Z 相等。
  game.js 非同步 DecompressionStream('deflate-raw') 解壓，就緒前/失敗
  fallback 無 z 遮擋直接畫球。球繪製 table z 為底合併本幀 drawnSprites
  相交 sprite 逐像素 min，sceneZ>ballDepth 才畫（zdrv paint_flat），
  ballDepth trunc+clamp（proj NormalizeDepth）。移除 false&& 停用與
  vis<40 半透明幽靈球（原版全隱）。offset=0 索引項正常處理。
  像素差驗證（有球/無球 canvas 對照）：開放區 101-147px、擋板停球
  99/147（下緣被裁）、緩衝器接觸下方 0（全遮）、發射道頂隧道 0（全隱）。
- FT 多球 drain 不立即補球（TDrain.cpp:31-41 只在 MultiballCount<=0
  設 timer；control.cpp:2748-2776 ControlCollision 每顆跑）：redeploy
  只刷新 armed（ResetAndTurnOn）、replay 只清 replayBall 設 redeploy
  armed，不 spawn/不切軌/不熄 lite38-40（_mbLiteCount 只在一般 drain
  分支遞減），最後一顆才 onDrain feed。oneway4 離開 Waiting 切
  Track1（:4595）、接受使命 Track2 重啟（:4193）、多球 Track3 重啟
  （table_set_multiball :1067）。鎖球跳過蟲洞燈 flash（sink 對色且
  MultiballCount==1 提前 return :1785-1793）；鎖球/grand 守衛改未鎖定
  球數 <=1（:1057,1073）；grand 已多球仍補 soundwave41（:2534）。
  FT 文字框置中；FT 開關殘留清理（關 pool cap 5M、重算 multiball；
  開墊當前玩家、多球中切 Track3）；locked 球不繪；FT 撞針最小 boost
  0.78125=50/64 increment。
- 作弊：Tab preventDefault（hidden<Tab>test）；hidden h 插入
  Player 1/10億第 2 名繞 cheatUsed（pb.cpp:627-633）；子鍵門控放寬
  （gameover 前 3 秒/between/feedwait 可用，b 限 playing/ready）；
  between 作弊歸屬下一位玩家；gmax gravityOn 全域僅一般 drain 清
  （tilt/重力井吐出不清）；quote 不被輸入清除（CreditsActive 只由
  credits 設 :991-998）、credits 清除門控僅 InGame（pb.cpp:578-584）、
  gameOver 清 credits/quote/idle；cheatBuf static 跨局保留（:906）；
  easy 開啟 lite196/195 flash 5s（gate disable :1282,1296）、blocker
  音、tilt 中啟用 blocker；rmax/hidden r 新階燈 flash 2s
  （cheat_bump_rank ResetAndTurnOn 2.0）；hidden b 上限 20 球、ready
  活球排水結算不進 onDrain；Shift+1/數字鍵盤編碼為 '1'。
- 選項：ShowMenu 狀態變數為真相（☰ 清 inline 同步 save、手機不自動
  撐開工具列）；玩家數真相來源（overlay 被擋還原 select、F2/新局鈕
  同步存）；FT 開關持久化進頁套用；工具列加改鍵鈕、改鍵 Esc 只取消
  等待、Cancel 快照還原；說明加還原所有設定鈕。
- 資產：PNG 索引 255 改純白 (255,255,255)：DAT palette[255]=(252,252,252)
  原轉 252 灰，132 檔 1791 像素逐一改白並驗證（含 table/background
  不透明版與球圖內嵌同步）。MIDI prog 72-95 lead/pad 家族（方波/鋸齒
  慢起音）。訊息框文字改白色（TextBoxColor 白）。
- 一致性：等寬 flex 與底部 safe-area CSS 回寫 style.css；harness
  進頁斷言改 ready+1 球（進頁立即開局）。單檔 build_single.py regex
  修正：舊版 data\.js 誤吃 assets_data 標籤，Step110 單檔實際缺
  assets_data（音效/MIDI/z 未內嵌）；Step111 單檔真正全內嵌。
推定（無直接證據，標明）：
- TABA2/TABA3 同檔降格未驗證推定：TABA3 內部曲名 TABA3A.MID，
  手邊無 FT 原檔可比對，Track3 暫以 TABA2 替代。
- MIDI lead/pad 音色參數、FT 文字框置中呈現為近似。
刻意偏離原版（標明）：
- 手機調整保留：進頁立即開局（跳燈光秀）、蓄力鈕 ready 顯示/發射
  display:none 剩餘按鈕平均寬、狀態格固定 144px。
- 缺失音效 fallback 維持（原版缺檔靜音）。
跳過項：
- FT 台面/解析度/CADET.DAT（無資產）；F12 除錯層省略（原版
  port_draw 除錯繪製，非遊戲邏輯）；z-map 方案B 全場景合成
  （邊際約 0.64% 像素，方案A 已涵蓋球遮擋）。
驗證：node --check 通過；extract_zmaps.py round-trip 300 張逐值相等；
headless harness_step111 全套 293 項斷言全過（demo 120 秒無 NaN；
P4 公式斷言偶發數值容差 flaky，重跑通過）。Playwright Chromium
截圖：桌面遊玩、手機進頁（ready/蓄力鈕顯示/狀態格 144px）、擋板
停球遮擋裁切。未做真機（手機觸控、實體手把、失焦/全螢幕實機、
長時間實玩、FT 多球實機節奏）驗證。

Step112（第五輪核對：物理/使命/渲染方案B）
證據與修正：
- 物理：坡道 facet 邊牆（TRamp.cpp:79-117，18 facet 每邊 mask2 有向牆，
  portal 邊依 1301/1302，移除中心線 guidance 與 s_ramp9/mask4 導引，
  facet 力保留）；stepBall 改原版距離子步（pb.cpp:394-462 stale rayMask、
  MaxDistance 不扣減、not_again/already_hit 跨幀、line MinDistance=0.002
  無 penetration push-out），s_ramp9 出口為原版離散碰撞稀有路徑
  （受控 gravScale=1.0 掃描 0/150→1/150；預設 1.25 近入口隨機
  0/1000→1/1000，未自創導引掩蓋）。主坡道入口 32 組成功 13→16、
  困球 0；demo 120s 困球 0。
- 擋板 boost dot（TFlipperEdge.cpp:150-176 正面線 dot=1、圓
  PerpC·法線）、line offset 錐形 0.611→0.4933、反衝
  CurrentAngle-=delta/(|MoveSpeed|*5)（TFlipper.cpp:170-182）；
  靜置球 maxV 尖峰 72.3→56.5，連續 boost 超 MAXV 消除。
- 球-球 swept TOI（pb.cpp:787-806，2R、等質量彈性交換、
  CollisionDisabledFlag）；最小球心距 0.600→0.673-0.762。
- sink/kickback 移除 proximity 自創半徑，改 offset 有向線橫越；
  already_hit 同邊每步只碰一次。
- 使命：Alien/BlackHole 完成與燃料中止不歸零 bumper 等級；
  FT 一般 drain 切 Track1（redeploy/replay 不切）；Waiting 不可
  選定使命（bits 照累積）；非 FT 事件順序 pending（裝置/組效果後
  才 missionEvent，accept ramp 不計入 Launch）；SpaceRadiation
  中止熄蟲洞箭頭保留 wormholeColor。
- 渲染方案B：全場景逐像素 z 合成（zdrv::paint dstZ>=srcZ 後畫贏，
  sprite lazy 像素快取、table 預填 scene/sceneZ、putImageData、
  球讀 sceneZ、簽名快取跳未變幀）；移除 shadowBlur 光暈；
  手機 skipPanel、wrapText 快取、kickback 幀 G.anim 0.1s、
  FT 文字框垂直置中、DOM 狀態變化才寫、燈光秀清單預建。
  合成差異：典型幀 742px(0.433%)、全燈 993px(0.579%)；
  render 成本桌面 1.82-2.02→0.35-0.37ms/幀、手機
  3.06-3.17→0.253ms/幀、靜態幀 ~0.023ms。
推定/限制：
- zip 版 file:// 外部 PNG 污染 canvas，方案B 自動 fallback 方案A
  painter（仍無光暈）；單檔 data URI/http 方案B 生效。
- FT 垂直置中以可見框高 54/98 計，非 DAT 框高 44/88。
- s_ramp9 出口成功率極低為原版幾何+離散碰撞結果；要可靠
  hyperspace 槽需另行批准刻意偏離。
刻意偏離原版（標明）：
- gravScale 預設維持 1.25（用戶原版設計）：重力 14.98 vs 原版
  11.99（+25%），終端速度 74.9 vs 59.9（MAXV=60 先綁），
  自由落體 0.5s 位移 1.81 vs 1.45；設定可調回 1.0。
- 手機調整保留：進頁立即開局、蓄力鈕 ready 顯示/發射
  display:none 剩餘平均寬、狀態格固定 144px。
驗證：node --check 通過；harness_step112 PASS 293 FAIL 0；
物理量化腳本 quant_step112.js/unit_step112.js（12/12）；
Playwright 截圖桌面/手機/坡道。未做真機驗證（手機觸控、
實體手把、長時間實玩、FT 多球實機節奏）。

Step113（第六輪反編譯核對，2026-12-20）：
原則：用戶明說「必須跟原版相同不能自創」。
- 【高】重力井捕捉消耗：a_kout1 捕捉當下清 gravityOn（全玩家）
  +lite62 熄（control.cpp:2164-2172），不可重複刷 50,000。
- 超空間 s_ramp9：trigger Line1 實體邊 mask2 只播音、
  triggerMask 改 2；kickout/hole 圓邊納入 stepBall TOI 搜尋
  迴圈（already_hit、captureActive 閘門），移除 post-step 鄰近
  捕捉；field box 照 TRamp 原版公式（含 Sic bug：yMin/xMax/
  yMax 對演進中 xMin 取 min/max）grid 量化判定；移除 mask2
  防護邏輯（y>6 重置/y<-13 鉗制/邊界重置），一般逃逸守衛
  （x<-11/x>11/y<-16 救援等）保留並標明為非原版保險。
- gravScale 預設 1.25 改回 1.0（原版 25*sin(0.5)=11.986，
  用戶最新原則覆蓋舊設計；滑桿仍可調，說明文字改預設 100=原版）。
- grid A/B 模擬（入口 100 組、gravScale=1.0）：all-segs
  sawMask2=46、exitMask1=39、kickout 捕捉 8-11；原版 grid
  候選集 sawMask2=46、exit=20-21、捕捉 9-10。grid 反而降低
  出口率，未啟用（world.useGrid=false，程式保留可切換）；
  主坡道入口 32 組 mask4=16、sawMask2=19。不加導引、
  不改 flag/kickout mask。
- 擋板 already_hit：同 tick 擋板邊只碰一次（搜尋排除，
  不只擋 boost；先前重複碰撞反覆扣速）。靜置球峰值速度
  frac .25/.5/.75/.95 = 31.2/40.6/53.3/59.5（單次 boost 量級，
  無 79.7 多次疊加）。
- 元件：sink 捕捉球隱藏（kickout/hole 可見）；shake 偏移
  洩漏修；creditsActive/quoteActive 外部 clearMission 同步清、
  gameover idle credits 門控（pb.cpp:292-297）；popup 弱擊
  不播 soft（更正 Step110 誤判）；oneway4/10 tilt 無副作用；
  ramp hole 佔據第二顆反彈；吐出佔據僅 sink 矩形
  |dx|,|dy|<=0.6；燃料 tilt 殺計時、耗盡不重觸發；kickback
  hot 音效/精靈每 0.1s 重複；bumper 升降級每顆播音；
  a_roll9 出區延遲再入不重設；THole z 漸落不還原。
- 疑似兩項查證：按住跨排水失效——證據支持、已修（spawn 不
  無條件清 pressed，僅多人換玩家清來源）；hidden 重打關閉
  ——證據不支持改（原版 modal 亦擋作弊緩衝、緩衝保留），
  不改。
- demo/輸入：FT demo 多球撞針蓄力（plungerCanCharge 不綁
  ready）；demo 燈光秀 F2 開正常新局跳秀；demo Esc 有效；
  1400 邊 x=2.0339；demo 橫越 ball.path 逐段+mask 檢查；
  排水重置 demoFlip/demoChargeAt；repeat 檢查移到 Esc/
  noteInput 前；滑鼠 window 有效（排除工具列/overlay/按鈕）、
  coarse touchZone mouse 轉發；撞桌門控放寬 between/
  feedwait/gameover 前 3 秒；gamepad hasFocus 閘門、
  overlay Start/Back。
- 電腦版進頁不能控制（用戶實機）：canvas tabindex=0、進頁
  window.focus()+canvas.focus({preventScroll})、pointerdown
  任意處（非按鈕/select/input/overlay）focus canvas，不搶
  overlay/改鍵/hsName。Playwright 桌面不點任何東西 Space
  蓄力 24.7 發射、Z 擋板舉起；iframe 嵌入模擬進頁 active=
  game、Space 直接蓄力發射。
- 滑鼠左右鍵擋板卡住（用戶實機）：根因 pointerup 在 iframe
  外放開收不到 + chord（左鍵按住按右鍵 Chromium 只送
  contextmenu 不送 pointerdown，實測）。修：pointermove/
  pointerdown/contextmenu 以 e.buttons bitmask 校正（bit 清
  釋放該鍵、buttons=0 全釋放、缺失左右 bit 補登記）、
  window blur/pointercancel 釋放。Playwright：左/右單按舉起
  放下、左右同時按 [1.22,-1.22] 依序放開各自獨立、拖出
  canvas 外放開落下、遺失 pointerup 後 pointermove buttons=0
  校正落下，皆通過。
- 音訊：savedFT 進頁首局正確軌；TABA2 ch3 program 預設 28、
  跨軌/跨圈保留 chanProg/chanCC；失焦 suspend/resume 不殺
  音效；pending 同步佔聲道（8 聲道偷最舊）；暫停開音樂立即；
  lead/pad 起音實作；flashLight 同子步相位錯開
  floor(i/2)*8.33ms（goal/trek 不錯開）；呈現離屏 drawImage
  取代 putImageData 直貼+面板未變快取 blit。
保留：進頁立即新局直接玩不用按新局、蓄力鈕邏輯、狀態格
固定高 144px（手機實測 ready/144px）。
驗證：node --check 通過；harness_step113 PASS 293 FAIL 0；
quant_step113 grid A/B/坡道/擋板；Playwright 桌面/手機/
iframe/滑鼠。未實機驗證：手機觸控手感、實體手把、長時間
實玩、FT 多球節奏、真實音訊輸出、用戶實際嵌入環境焦點。

Step114（密技全做完，2026-12-20）：
稽核結論：字串密技 8 組原已全實作（hidden test/gmax/1max/
bmax/rmax/easy mode/quote/credits，control.cpp:902-990
尾綴比對），本步補 hidden test 子功能（pb.cpp:618-647、
winmain.cpp:334,907-978）：
- hidden test 滑鼠拖球：cheat_mode 左鍵按住每幀 ballset
  （pb.cpp:268-280 sensitivity=7000，dx=(lastX-x)/視窗寬、
  dy=(y-lastY)/視窗高；x 向左為正故滑鼠右移球往畫面右），
  左鍵不打擋板（noInput），放開/失焦恢復。手機台面觸控
  拖球同理不打擋板（HTML 對應，觸控列按鈕仍打擋板）。
  Playwright 桌面/手機實測球跟隨拖曳、擋板不舉。
- y FPS 顯示（Updates/sec、Frames/sec 寫標題+畫面頂欄，
  winmain.cpp:306-320,933-937）；g frame time 圖表
  （target=1000/120ms、yMax=2*target、avg/dev，
  RenderFrameTimeDialog）；o 調色盤測試圖（plt 生成公式
  winmain.cpp:915-932，前 10 系統色灰階示意）；F12
  port_draw 碰撞邊除錯繪製（segs 依 mask 青/洋紅/黃、
  circles 綠/橙、擋板紅線；decomp TEdgeSegment::port_draw
  本身為空殼，此為 HTML 視覺化）；F10 single_step（凍結
  自動 frame、擋動作鍵與作弊 buffer/子鍵 pb.cpp:578，
  F2/F3 解除 winmain end_pause/pause）；cheat_mode 時 F1
  單步 frame(10ms) 優先於說明（winmain.cpp:938-940）。
  y/g/o 打字觸發同原版（打 gmax 的 g 亦切換圖表）。
- 密技命中後不清 buffer，對齊 decomp 尾綴比對
  （buffer 恆 11 字元移位，control.cpp:902-906）。
- 手機密技輸入 UI（HTML 額外功能，桌面亦可用）：說明
  overlay「密技」區按鈕列，8 組字串密技 + hidden 子鍵
  b/h/r/s/i/j/y，點按關 overlay 後逐字 dispatch
  keydown/keyup 走同鍵盤路徑（對應 PushCheat）；子鍵未開
  hidden test 時提示不觸發。Playwright 手機實測
  hidden test 按鈕開啟、子鍵 b 加球。
- 不做網路傳聞無證據密技：hmax/omax 等在 decomp
  pbctrl_bdoor_controller 與 winmain cheat 鍵查無此字串，
  輸入無效果（harness 斷言）。
保留：進頁立即新局直接玩不用按新局、進頁焦點、滑鼠
左右鍵不卡、蓄力鈕邏輯、狀態格固定高 144px。
驗證：node --check 通過；harness_step114 PASS 333 FAIL 0
（每項密技觸發斷言）；Playwright 桌面拖球/F12 截圖、
y/g/o 切換、手機密技按鈕/觸控拖球，無 pageerror。
未實機驗證：真手機觸控手感、實體手把。

Step115（撞柱沒反應 + 左鍵擋板 + 密技選單，2026-12-20）：
- 撞柱 bug 根因證實：stepBall 碰撞當下先設 bumperLockUntil
  =now+0.1，事件 handleHit 再查 lockUntil 必為 true，
  G.anim 閃爍與 playSound(26) 永遠不觸發（分數/boost 正常，
  故看起來「沒反應」）。對照原版 TBumper.cpp:104-125：
  首次 DefaultCollision projSpeed>Threshold(401=2.5) 才
  Fire（閃爍+Threshold 拉到 1e9 鎖 TimerTime 407=0.1s）；
  TCollisionComponent.cpp:56-75 鎖定期 projSpeed>0.2 仍播
  SoftHit（1101 同為 26），不 Fire 不計分，boost d=0
  （attack 17/launch 12，鎖定期抑制）。修法：事件帶碰撞前
  鎖定狀態 ev.locked，鎖只擋重複觸發不擋首次；tilt 不
  Fire 不設鎖。同型「先設鎖再查鎖」全專案僅此一處
  （cooled() 首次回 false 正常，其餘 Until 皆非此型）。
- 滑鼠左鍵不觸發左擋板根因：hidden test 開啟後左鍵改
  拖球（原版 noInput），但無狀態指示、跨局保留，且再打
  hidden test 關閉時首字 h 子鍵開高分 overlay，後續字被
  overlay 門控擋掉、buffer 永遠湊不滿，cheat_mode 卡死
  只能重載。修法：overlay 開啟時 hiddenTest 開著仍餵
  cheat buffer（逃生門）；toggle 關閉時自動關 h 開的
  高分 overlay 並回焦點、釋放拖球；hint 列顯示
  「hidden test 開啟」指示（HTML 額外）。
- 密技選單（HTML 額外功能，用戶要求）：工具列上方
  「密技 ▾」按鈕（手機在 ☰ 旁），下拉選單點選觸發
  8 組字串密技 + hidden 子鍵 b/h/r/s/i/j/y/F12/F10，
  顯示開關狀態（hidden test/gmax/bmax/easy mode/y/
  F12/F10 ●開○關，quote/credits 標 FT 限定），子鍵未開
  hidden test 時提示不觸發；點選走同鍵盤路徑、關選單、
  焦點回遊戲；選單 max-height 70dvh 可捲動不擠版面。
  說明頁密技區保留。Esc 只關選單不跳離開確認。
保留：進頁立即新局直接玩不用按新局、進頁焦點、滑鼠
左右鍵不卡、蓄力鈕邏輯、狀態格固定高 144px。
驗證：node --check 通過；harness_step115 PASS 357 FAIL 0
（撞柱 anim/音效26/計分500/boost/鎖定期不重複/弱擊
soft 音、滑鼠左右鍵、hidden test 開關死結、密技選單
17 項點選與狀態）；Playwright 桌面左/右/同時按、選單
點選開關 hidden test 與拖球/恢復、撞柱閃爍截圖（分數
500），手機密技按鈕/選單/gmax 點選，無 pageerror。
未實機驗證：真手機觸控手感、實體手把。

Step116（密技選單補 g/o，2026-12-20）：
- CHEAT_MENU_ITEMS 新增 hidden test 子鍵 g（frame time
  圖表，state=dbg.gr）與 o（調色盤，state=dbg.palette），
  顯示 ●開/○關，點選 sendCheatKeys 走同鍵盤路徑；
  未開 hidden test 時同其他子鍵提示不觸發。選單共
  19 項（8 字串密技 + 11 子鍵）。
- 說明頁密技區子鍵按鈕新增 g/o（y/g/o 皆顯示開關
  狀態），點按關 overlay 後逐字 dispatch 同鍵盤路徑。
- 版號 ?v=116、手機狀態列 Step116。
驗證：node --check 通過；harness_step116 PASS 371 FAIL 0
（選單 19 項、g/o 未開 hidden test 擋下、點選開/關與
狀態顯示、說明頁 g/o 按鈕與狀態）；Playwright 桌面
選單點 g（gr=true、圖表顯示）/o（palette=true）、說明頁
點 g 關閉，無 pageerror；選單截圖
pinball-step116-cheatmenu.png。
未實機驗證：真手機觸控手感、實體手把。

Step117（手機觸控擋板感應修復，2026-12-20）：
用戶回報 Step116 手機直接觸碰畫面左右側擋板很難按、
之前很好感應。比對 Step112：touchZone 尺寸/位置/
pointer-events 未變，版面量測 stage 390x502 相同；
變差來源為 Step113 後新增干擾：每次 pointerdown
capture 階段 canvas.focus()（觸控也 focus，易捲動/
pointercancel）、window pointerup 觸控誤釋放滑鼠
來源、長按 contextmenu 全釋放。
修法：
- bindTouch 改 pointer+touch 雙路徑（touchstart/end/
  cancel，identifier 各計 key，down 只觸發一次、兩路
  都放開才 up，多點同時左右、滑動 capture 不失效）。
- 觸控 pointerdown 不 focus canvas（滑鼠/鍵盤焦點
  行為保留）；window pointerup/cancel 忽略 touch；
  台面/觸控列 contextmenu 不釋放。
- 感應區擴大：coarse pointer 時 touchZone 上延
  146px 覆蓋狀態格、下延 88px 覆蓋觸控列間隙
  （按鈕/工具列/密技選單 z-index 在上仍可點）；
  -webkit-touch-callout/tap-highlight 關閉。
- 版號 ?v=117、手機狀態列 Step117。
驗證：node --check 通過；harness_step117 PASS 371
FAIL 0（首跑 P4 偶發容差 1 項，重跑全過）；Playwright
手機 CDP 多點觸控左右半邊 10 位置（含邊緣/狀態格/
下方）全感應、同時左右、放左留右、滑動、快速連點
10/10、觸控列按鈕與密技選單可點、截圖雙擋板舉起；
桌面滑鼠左右鍵回歸正常，無 pageerror。
未實機驗證：真手機觸控手感（需用戶實機確認）、
實體手把。

Step118（Chrome 525x738 台面超小+無聲、Frame Times 圖表誤開、拖球沒反應，2026-12-21）：
用戶 Chrome DevTools responsive 525x738 公開連結截圖：
台面超小、沒聲音；按密技出現 Frame Times 圖表；
拖球密技沒反應。
根因與修法：
- 版面：canvas 舊公式 width:min(100vw,(100dvh-304px)
  *365/470) 固定預留 304px，iframe 內 dvh=iframe 高
  (約445) 時台面只剩約110px。改 #wrap height:100dvh
  flex、#stage 吃剩餘高度、JS fitCanvas 依 stage 實際
  尺寸等比填滿 (ResizeObserver/visualViewport/旋轉/
  全螢幕)；狀態格固定高 clamp(80px,19dvh,144px)
  不隨文字跳版，短高 (<=560px) 狀態64/觸控列52；
  觸控列固定高，蓄力鈕隱藏不跳動。量測：525x738
  canvas 364x469、390x844 382x491、1280x800
  772x639、iframe445 220x284 (舊約110x141)。
- 聲音：ensureAudio resume 被 hasFocus 擋，DevTools/
  iframe 點擊不一定送 focus 事件，hasFocus 卡 false
  永久無聲，blur 後音樂 stop 也無人補啟。改
  unlockAudio：任一手勢 (pointerdown/up、touchstart/
  end、click、keydown capture) 手勢內建立/resume
  context+靜音 buffer 解鎖+補啟音樂+hasFocus 拉回；
  ensureAudio 已解鎖後只擋暫停/隱藏；statechange
  轉 running 補啟音樂。實測點擊後 context running、
  blur+click 恢復 running+音樂。
- Frame Times：y/g/o/F12/F10 只在 hiddenTest 開啟
  且非字串密技輸入中觸發 (選單/說明派送標記字串
  vs 子鍵；手打前綴如 gmax 的 g、quote 的 o、easy
  mode 的 y 皆抑制)，選單點 g 仍可開關；除錯
  overlay 預設關、新局/關 hidden test 清除不殘留。
- 拖球：ready 球 state='plunger'，ballset 只動
  live 球故沒反應。改含 plunger 球，拖動轉
  live/playing；上方密技鈕顯示「●拖球中」、hint
  明示左鍵/觸控按住台面拖曳。實測選單開 hidden
  test 後桌面 525/1280 與手機觸控拖 ready 球
  y 11.7->約5-8、state playing。
- 版號 ?v=118、手機狀態列 Step118。
驗證：node --check 通過；harness_step118 PASS 379
FAIL 0；Playwright 三尺寸+iframe 截圖、音訊狀態
斷言、選單 gmax 不開圖表/選單 g 開圖表/手打 gmax
不切換/F2 清除、拖球前後位置，無 pageerror。
未實機驗證：真手機/Chrome 實機聲音與觸控手感。

Step119（手機實機卡頓優化，2026-12-21）：
用戶手機玩起來很卡。量測 (Playwright 手機 viewport
390x844/525x738、DPR 2.625、CPU throttling 4x/6x、
球 live 實玩 10s)：canvas 內部已是 365x470 (CSS
382x491)，非解析度過高；主因逐幀全幅 z 合成
(table 複製 686KB+sceneZ 343KB+sprite 逐像素) +
putImageData 全幅上傳 + drawImage 放大，6x throttle
update 2.64ms/幀 + render 2.87ms/幀 (合成 1.01)，
真機 CPU/GPU 較弱再疊 iframe 合成即卡。優化不改
規則/速度語意 (120UPS、物理判定不變)：
- base 場景快取：sprite 清單 hash 未變只 blit base
  離屏 + 球小圖 z overlay (sceneZ>ballDepth 同規則)，
  不再逐幀全幅複製/合成/上傳；清單變化走髒區
  重合成 (diff bbox 內 table 預填+sprite z，結果同
  全幅) + putImageData 髒區上傳，髒區>60% 才全幅。
- 場景簽名 join 字串改 FNV hash；mobileInfo 原始值
  未變不建 html；canvas context alpha:false+
  desynchronized 且快取不逐幀 getContext。
- 碰撞 AABB 預篩 (精確拒絕，邊距 0.5>子步位移
  0.15+offset 0.3+容差，判定不變)；oneway 邊預篩
  清單；Object.entries/values、Set、GOAL_LIGHTS 等
  逐幀/逐 tick 配置改 for-in/小陣列/預建常數。
- MIDI 聲道輸出節點 (gain/pan/send/chorus) 依
  聲道+CC 快取重用，不逐音符建節點；殘響脈衝
  1.6->1.0s 降音訊執行緒成本 (音色微差)。
- 新增 __pinball.perf 計數 (upd/ren/comp/present
  ms、base hit/miss) 供實機量測。
量測前後 (6x throttle)：390x844 update+render
5.51->4.27ms/幀、合成 1.01->0.27ms，p95 16.8->
16.7ms；525x738 5.58->4.83ms、合成 1.02->0.44，
p95 16.8->16.7ms (headless 主機快，真機收益以
全幅上傳消除為主)。base hit 約半數幀，其餘髒區。
版號 ?v=119、手機狀態列 Step119。
驗證：node --check 通過；harness_step119 PASS 379
FAIL 0；Playwright 手機雙指觸控雙擋板、密技選單
19 項點 gmax、點擊後 audio running、桌面 Space
發射 playing，截圖畫質不劣化，無 pageerror。
未實機驗證：真手機幀率/手感需用戶實機確認。

Step120（手機上排新局/暫停直接顯示，2026-12-21）：
用戶要求手機版「新局」「暫停」直接顯示在上排
（原藏在 ☰ 選單，上排只有 ☰ 與密技）。上排新增
手機專用「新局」「暫停」按鈕（pointer:coarse 或
寬<=900px 才顯示，桌面隱藏、工具列不變），與 ☰、
密技同排；暫停鈕顯示狀態（暫停/繼續），與工具列
暫停鈕同步（syncPauseBtns，新局/stopDemo 亦同步）。
點按走同工具列 handler，blur 不搶擋板觸控感應。
版號 ?v=120、手機狀態列 Step120。
驗證：node --check 通過；harness_step120 PASS 379
FAIL 0；Playwright 390x844 上排 ☰/新局/暫停/密技
同排（canvas 382x491 同 Step119 不壓台面）、
525x738 同排（canvas 364x469）、點暫停變「繼續」
再點恢復、點新局開新局、桌面上排按鈕隱藏且
Space 發射回歸正常，無 pageerror。
未實機驗證：真手機觸控手感。
