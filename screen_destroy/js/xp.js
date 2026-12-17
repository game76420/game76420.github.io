'use strict';
/* Step 13：手機觸控 (單點圖示/觸控工具列/長按工作列按鈕)。Step 12：程式關閉後移除全部破壞效果、損傷累積歸零。Step 11：執行後工作列出現 Desktop Games 按鈕（原版圖示，左鍵最小化/還原、
   右鍵還原/最小化/關閉），使用者名稱改 user，XP 介面更擬真（右鍵選單/工作列/
   開始功能表/桌布/頭像）。Step 10：「螢幕破壞」啟動圖示改用原版 exe 圖示 pic01（與 upload.exe RT_ICON id1 32x32 逐像素相同，
   桌面/快速啟動/開始功能表共用）；視窗命中 move 節流、crack 快取，減少移動時 layout 讀取。
   Step 9：開局先進 XP 桌面，雙擊「螢幕破壞」圖示（或開始功能表）才啟動遊戲；Esc 離開回桌面（損傷保留，重開才還原）。
   Step 8：XP 更還原（歡迎畫面/關機藍幕/經典關機對話框/右鍵選單/厚框視窗）＋重開還原新桌面。
   Step 6 新增（非原版 exe 邏輯）：Windows XP 桌面還原、錯誤視窗、藍屏 BSOD。
   Step 7：右鍵改跳原版選單小視窗（js/main.js），移除 Step 6 XP 右鍵小視窗。
   圖示/桌布/視窗外觀皆 CSS/SVG 自繪近似 XP，無外連素材。
   錯誤提示音為 Web Audio 合成「叮」聲（新增合成，非原版 32 wav，不借用工具音效）。
   原版九工具/音效映射/殺白蟻在 js/main.js，未退化。 */
const $x=id=>document.getElementById(id);
const deskEl=$x('desk'),winLayer=$x('winLayer'),startBtn=$x('start'),startMenu=$x('startMenu');
let pandaInfected=false,pandaTimers=[]; /* Step14 假熊貓燒香 (宣告移檔頭) */
let damageScore=0,totalDamage=0,lastErrorAt=0,bsodByDamage=false; /* Step12: 程式關閉歸零 (宣告移檔頭) */
const USER_NAME='user'; /* Step11: 使用者名稱 (開始功能表/歡迎畫面/文件路徑/命令提示字元) */
/* damageScore 等宣告已移至檔頭 (syncGameTask 需在工作列建立時存取) */ /* 損傷累積 (Step12: 程式關閉時歸零) */
const game=()=>window.__game||{getState:()=>'play',getTool:()=>0,setState(){},chooseTool(){},loopStopAll(){},pressEnd(){},cancelPress(){},isRunning:()=>false,isMinimized:()=>false};

/* ---------- 自繪 XP 風格圖示（SVG 近似） ---------- */
const IC={
 folder:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icFold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeeb0"/><stop offset=".55" stop-color="#f7d774"/><stop offset="1" stop-color="#e8b93e"/></linearGradient></defs><path d="M4 13a3 3 0 0 1 3-3h12l5 6h17a3 3 0 0 1 3 3v2H4Z" fill="#f2c94c" stroke="#a87b12"/><path d="M4 19h40l-3.6 18.4A3 3 0 0 1 37.5 40H10a3 3 0 0 1-2.9-2.4Z" fill="url(#icFold)" stroke="#a87b12"/><path d="M4 19h40l-1.2 6H5.4Z" fill="#fff6cf" opacity=".85"/><path d="M8 35h33" stroke="#d9a92e" stroke-width="1.4" opacity=".7"/></svg>',
 docs:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icDocsF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffedb3"/><stop offset=".5" stop-color="#f7d774"/><stop offset="1" stop-color="#e0aa32"/></linearGradient><linearGradient id="icDocsB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2c94c"/><stop offset="1" stop-color="#d99e22"/></linearGradient></defs><ellipse cx="24" cy="43.5" rx="18" ry="2.6" fill="#000" opacity=".22"/><path d="M5 16.5a3 3 0 0 1 3-3h10.5l4.6 5.4H40a3 3 0 0 1 3 3v2.4H5Z" fill="url(#icDocsB)" stroke="#9c6f0e"/><g transform="rotate(-5 19 18)"><rect x="11" y="5.5" width="16" height="22" rx="1.4" fill="#fff" stroke="#9db8d8"/><path d="M14.4 11h9.2M14.4 15.2h9.2M14.4 19.4h6.4" stroke="#7aa6e8" stroke-width="1.9"/></g><g transform="rotate(6 31 18)"><rect x="23.5" y="6.5" width="15" height="21" rx="1.4" fill="#fff" stroke="#9db8d8"/><rect x="26" y="9.5" width="10" height="11" fill="#79b6f2"/><circle cx="29" cy="13" r="1.9" fill="#ffd94a"/><path d="M26 20.5l3.6-3.8 2.6 2.6 1.8-1.8 2 3Z" fill="#5da90c"/></g><path d="M3.6 23.5h40.8l-3.8 15.9A3.4 3.4 0 0 1 37.3 42H10.4a3.4 3.4 0 0 1-3.3-2.6Z" fill="url(#icDocsF)" stroke="#9c6f0e"/><path d="M3.6 23.5h40.8l-1.4 5.8H5.2Z" fill="#fff6cf" opacity=".9"/><path d="M8.5 37.5h31" stroke="#d9a92e" stroke-width="1.5" opacity=".75"/></svg>',
 computer:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icPcCase" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4efdd"/><stop offset=".7" stop-color="#ddd6bc"/><stop offset="1" stop-color="#b8b294"/></linearGradient><linearGradient id="icPcScr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6fd6"/><stop offset=".58" stop-color="#79b6f2"/><stop offset=".6" stop-color="#8fd11f"/><stop offset="1" stop-color="#3f7d05"/></linearGradient></defs><ellipse cx="24" cy="44.5" rx="19" ry="2.4" fill="#000" opacity=".22"/><rect x="31" y="7" width="13.5" height="34" rx="2.2" fill="url(#icPcCase)" stroke="#8a8468"/><rect x="33.4" y="10" width="8.8" height="3.2" rx="1" fill="#c9c2a4" stroke="#8a8468"/><rect x="33.4" y="15" width="8.8" height="3.2" rx="1" fill="#c9c2a4" stroke="#8a8468"/><circle cx="37.8" cy="23.5" r="2.4" fill="#e8e2cc" stroke="#8a8468"/><circle cx="37.8" cy="23.5" r="1" fill="#5da90c"/><path d="M34 30h7.6M34 33.4h7.6" stroke="#a39b7c" stroke-width="1.5"/><rect x="3" y="9" width="31" height="24.5" rx="3.2" fill="url(#icPcCase)" stroke="#8a8468"/><rect x="6" y="12" width="25" height="17.5" rx="1.4" fill="url(#icPcScr)"/><ellipse cx="13.5" cy="16.4" rx="5" ry="2" fill="#fff" opacity=".95"/><path d="M6 24.6c4.6-3.6 9.6-4.6 14.6-2.8 3.8 1.3 7.2 1.2 10.4-.4v8.1H6Z" fill="#5da90c"/><path d="M7.5 13l7.5 15" stroke="#fff" stroke-width="2.6" opacity=".22"/><circle cx="29.8" cy="31.2" r="1.15" fill="#5da90c"/><path d="M14.5 36.6h8l1.8 4.6H12.7Z" fill="#d8d2ba" stroke="#8a8468"/><rect x="9.5" y="41.2" width="18" height="2.7" rx="1.35" fill="#b8b294" stroke="#8a8468"/></svg>',
 network:'<svg viewBox="0 0 48 48"><defs><radialGradient id="icNetG2" cx=".35" cy=".3" r=".95"><stop offset="0" stop-color="#d8f2ff"/><stop offset=".5" stop-color="#6db9f2"/><stop offset="1" stop-color="#1f5fa8"/></radialGradient><linearGradient id="icNetM2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4efdd"/><stop offset="1" stop-color="#cfc7a8"/></linearGradient></defs><ellipse cx="24" cy="45" rx="19" ry="2.2" fill="#000" opacity=".2"/><circle cx="24" cy="14.5" r="12.5" fill="url(#icNetG2)" stroke="#1f5fa8"/><path d="M12.2 14.5h23.6M24 2.4c-6.4 7.4-6.4 16.8 0 24.2 6.4-7.4 6.4-16.8 0-24.2M14.6 7.4c5.6 3 13.2 3 18.8 0M14.6 21.6c5.6-3 13.2-3 18.8 0" fill="none" stroke="#1f5fa8" stroke-width="1.5"/><path d="M15.4 9c2.4-1 5-.4 6.4 1.4-1.6 1.8-4.4 2-6.4.6Z" fill="#3f9e2c" opacity=".85"/><ellipse cx="18.6" cy="8.2" rx="4.4" ry="2.2" fill="#fff" opacity=".8"/><rect x="1.5" y="29" width="21" height="15.5" rx="2.4" fill="url(#icNetM2)" stroke="#8a8468"/><rect x="4.6" y="32" width="14.8" height="8.8" fill="#2f7fe0"/><path d="M4.6 37.6c3.4-2.4 7-2.8 10.4-1.4 1.6.6 3 .6 4.4 0v4.6H4.6Z" fill="#5da90c"/><rect x="25.5" y="29" width="21" height="15.5" rx="2.4" fill="url(#icNetM2)" stroke="#8a8468"/><rect x="28.6" y="32" width="14.8" height="8.8" fill="#79b6f2"/><path d="M28.6 37.6c3.4-2.4 7-2.8 10.4-1.4 1.6.6 3 .6 4.4 0v4.6H28.6Z" fill="#5da90c"/></svg>',
 recycle:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icBin3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2f9ff"/><stop offset=".35" stop-color="#c4e0f6"/><stop offset=".72" stop-color="#8fbce4"/><stop offset="1" stop-color="#6d9fc9"/></linearGradient></defs><ellipse cx="24" cy="44.8" rx="14" ry="2.2" fill="#000" opacity=".2"/><path d="M17 11.5c.8-3.4 3.4-5.4 6.8-5 3 .4 4.8 2.4 5 5l-3 .8c-.4-1.6-1.4-2.6-3-2.6-1.8 0-3 1.2-3.4 3Z" fill="#fff" stroke="#b8c8d8"/><path d="M12.5 15h23l-2.4 25.6A3.6 3.6 0 0 1 29.5 44h-11a3.6 3.6 0 0 1-3.6-3.4Z" fill="url(#icBin3)" stroke="#4f7ba6" fill-opacity=".94"/><path d="M16.8 19.5l1.6 20M31.2 19.5l-1.6 20" stroke="#fff" stroke-width="2.4" opacity=".55"/><g fill="none" stroke="#2e7d32" stroke-width="3" stroke-linecap="round" opacity=".92"><path d="M19.5 27.5a6.4 6.4 0 0 1 8.6-3.4"/><path d="M29.8 30.5a6.4 6.4 0 0 1-5.4 6.6"/><path d="M18.8 32.8a6.4 6.4 0 0 0 4.6 4.4"/></g><g fill="#2e7d32" opacity=".92"><path d="M29.6 20.6l.4 4.6-4.4-1.2Z"/><path d="M28.4 39.4l-4.4 1.4 1-4.4Z"/><path d="M15.8 30.4l4.4-1.2-.8 4.4Z"/></g><rect x="9.4" y="11.6" width="29.2" height="5" rx="2.4" fill="#d9ecfb" stroke="#4f7ba6"/><path d="M11.5 13.4h25" stroke="#fff" stroke-width="1.6" opacity=".85"/></svg>',
 ie:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icIeE2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5db2f5"/><stop offset=".55" stop-color="#1f7fe0"/><stop offset="1" stop-color="#0f56b8"/></linearGradient><linearGradient id="icIeGold3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe28a"/><stop offset=".55" stop-color="#f2b33c"/><stop offset="1" stop-color="#c47f12"/></linearGradient></defs><ellipse cx="24" cy="44.5" rx="16" ry="2.2" fill="#000" opacity=".2"/><path fill-rule="evenodd" d="M24 5a19 19 0 1 0 0 38 19 19 0 0 0 0-38Zm1.5 8.2a10.8 10.8 0 1 1 0 21.6 10.8 10.8 0 0 1 0-21.6Z" fill="url(#icIeE2)"/><rect x="9" y="20.6" width="30" height="6.8" fill="url(#icIeE2)"/><path d="M12 12.5a15 15 0 0 1 9-5.4" fill="none" stroke="#a8dcff" stroke-width="2.4" opacity=".85" stroke-linecap="round"/><path d="M3.8 34.6c10.6 7.8 27.8 7.8 38.6-2.4-2 8.6-10.6 14-20.3 14S5.8 41.2 3.8 34.6Z" fill="url(#icIeGold3)"/><path d="M6.4 36.4c9.4 6 23.4 6.2 33-1" fill="none" stroke="#a86a0a" stroke-width="1.4" opacity=".75"/></svg>',
 pic:'<svg viewBox="0 0 48 48"><rect x="6.5" y="8.5" width="35" height="31" rx="2" fill="#fff" stroke="#8aa8c8"/><rect x="10" y="12" width="28" height="24" fill="#79b6f2"/><circle cx="17.4" cy="18.6" r="3.4" fill="#ffd94a" stroke="#e8a812"/><ellipse cx="28" cy="16.4" rx="6" ry="2.2" fill="#fff" opacity=".9"/><path d="M10 36l9.6-10.6 6.6 6.6 4.8-4.8 7 8.8Z" fill="#5da90c"/><path d="M19.6 25.4l2.2 2.4-2 .6-1.8-1Z" fill="#fff"/><path d="M6.5 39.5h35" stroke="#d4e2f2" stroke-width="1.4"/></svg>',
 music:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icMus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeeb0"/><stop offset="1" stop-color="#eebd45"/></linearGradient></defs><path d="M4 15a3 3 0 0 1 3-3h11l5 6h18a3 3 0 0 1 3 3v1H4Z" fill="#f2c94c" stroke="#a87b12"/><path d="M4 21h40l-3.4 17.4A3 3 0 0 1 37.7 41H10a3 3 0 0 1-2.9-2.4Z" fill="url(#icMus)" stroke="#a87b12"/><path d="M29.5 13v14.8a4.8 3.9 0 1 1-1.9-3.6V16.4l8.6-1.9v12.4a4.8 3.9 0 1 1-1.9-3.6V10.6Z" fill="#2f6fb8" stroke="#1c4fc0"/></svg>',
 control:'<svg viewBox="0 0 48 48"><rect x="6" y="9" width="36" height="30" rx="3" fill="#ece9d8" stroke="#8a8468"/><path d="M6 17h36" stroke="#b8b294"/><circle cx="15" cy="28" r="5.4" fill="#fff" stroke="#6d93b8"/><path d="M15 24v4l3 2" stroke="#d64a2c" stroke-width="2" fill="none"/><path d="M26 23h11M26 29h11M26 35h8" stroke="#7aa6e8" stroke-width="2.6"/><circle cx="11" cy="13" r="1.8" fill="#d64a2c"/><circle cx="17" cy="13" r="1.8" fill="#f2b33c"/><circle cx="23" cy="13" r="1.8" fill="#5da90c"/></svg>',
 help:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#2f7fe0" stroke="#1c4fc0"/><path d="M18 17a6.5 6.5 0 1 1 8.6 6c-1.8.8-2.6 1.8-2.6 4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="35" r="2.8" fill="#fff"/></svg>',
 search:'<svg viewBox="0 0 48 48"><circle cx="20" cy="20" r="12" fill="#cfe8ff" fill-opacity=".7" stroke="#5b84d6" stroke-width="3.4"/><path d="M29 29l11.5 11.5" stroke="#8a6d2f" stroke-width="6.4" stroke-linecap="round"/><path d="M13.6 15.6a7.4 7.4 0 0 1 5.2-4.2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
 run:'<svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="28" rx="3" fill="#fff" stroke="#8aa8c8"/><path d="M6 18h36" stroke="#b8c8d8"/><path d="M12 27l7 4-7 4M23 35h12" stroke="#2f6fb8" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
 notepad:'<svg viewBox="0 0 48 48"><path d="M14 4h16l8 8v32H14Z" fill="#fff" stroke="#8aa8c8"/><path d="M30 4v8h8" fill="#dbe8fb" stroke="#8aa8c8"/><path d="M14 4h5v40h-5Z" fill="#5b84d6"/><path d="M22 16h12M22 21.5h12M22 27h12M22 32.5h8" stroke="#7aa6e8" stroke-width="2"/><path d="M33 36l6.5-6.5 3 3L36 39l-4 .8Z" fill="#f2b33c" stroke="#a87b12"/></svg>',
 paint:'<svg viewBox="0 0 48 48"><path d="M24 5a19 19 0 1 0 0 38c3 0 3-4 6-4h4a8 8 0 0 0 8-8c0-3-3-4-6-4H24Z" fill="#f4ecd8" stroke="#b8a878"/><circle cx="15" cy="17" r="4.2" fill="#e33"/><circle cx="27" cy="13" r="4.2" fill="#2f7fe0"/><circle cx="36" cy="22" r="4.2" fill="#5da90c"/><circle cx="14" cy="31" r="4.2" fill="#f2b33c"/><circle cx="24" cy="24" r="3" fill="#ae00ff"/><path d="M34 34l9-9 4 4-9 9-5 1Z" fill="#8a5a2b"/><path d="M43 25l4 4-2.4 2.4-4-4Z" fill="#333"/></svg>',
 media:'<svg viewBox="0 0 48 48"><defs><radialGradient id="icMed" cx=".38" cy=".3" r=".95"><stop offset="0" stop-color="#ffc46b"/><stop offset=".6" stop-color="#f28c28"/><stop offset="1" stop-color="#d96a12"/></radialGradient></defs><circle cx="24" cy="24" r="19" fill="url(#icMed)" stroke="#b85a0e"/><circle cx="24" cy="24" r="13.5" fill="#fff" opacity=".24"/><path d="M19.5 15.5 34 24 19.5 32.5Z" fill="#fff"/><ellipse cx="17" cy="13" rx="6" ry="3" fill="#fff" opacity=".45"/></svg>',
 mail:'<svg viewBox="0 0 48 48"><rect x="5" y="11" width="38" height="27" rx="3" fill="#fff" stroke="#8aa8c8"/><path d="M5.8 13.5 24 27 42.2 13.5" fill="none" stroke="#2f7fe0" stroke-width="3"/><path d="M6 36l11-9M42 36L31 27" stroke="#c8d8ec" stroke-width="2.2"/><path d="M5 15.5 12 11h24l7 4.5" fill="none" stroke="#e8a812" stroke-width="1.6" opacity=".8"/></svg>',
 drive:'<svg viewBox="0 0 48 48"><defs><linearGradient id="icDrv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0f0f0"/><stop offset="1" stop-color="#b8b8b8"/></linearGradient></defs><rect x="6" y="14" width="36" height="20" rx="3.4" fill="url(#icDrv)" stroke="#888"/><rect x="10" y="18.4" width="20" height="4.4" rx="2.2" fill="#a8c8e8"/><circle cx="37" cy="29.4" r="2.5" fill="#5da90c"/><path d="M10 29.4h16" stroke="#999" stroke-width="2.4"/><path d="M6 24h36" stroke="#d8d8d8" stroke-width="1.4"/></svg>',
 file:'<svg viewBox="0 0 48 48"><path d="M13 4h17l8 8v32H13Z" fill="#fff" stroke="#8aa8c8"/><path d="M30 4v8h8" fill="#dbe8fb" stroke="#8aa8c8"/><path d="M18 20h15M18 26h15M18 32h10" stroke="#b8c8d8" stroke-width="2.2"/></svg>',
 exe:'<svg viewBox="0 0 48 48"><rect x="8" y="7" width="32" height="34" rx="3" fill="#ece9d8" stroke="#8a8468"/><path d="M8 10a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v5H8Z" fill="#245edb"/><path d="M13 22h22M13 28h22M13 34h13" stroke="#9db8d8" stroke-width="3"/><circle cx="36" cy="36" r="7.4" fill="#5da90c" stroke="#3f7d05"/><path d="M32.6 36.2l2.4 2.4 4.6-4.8" stroke="#fff" stroke-width="2.3" fill="none" stroke-linecap="round"/></svg>',
 user:'<svg viewBox="0 0 48 48"><circle cx="24" cy="13" r="7.5" fill="#fff" stroke="#8a5a2b" stroke-width="1.6"/><path d="M17 24c2.4-2 11.6-2 14 0l1.6 5H15.4Z" fill="#fff" stroke="#8a5a2b" stroke-width="1.6"/><path d="M18.5 29h11l2.8 9H15.7Z" fill="#fff" stroke="#8a5a2b" stroke-width="1.6"/><rect x="12.5" y="38" width="23" height="4.6" rx="2" fill="#fff" stroke="#8a5a2b" stroke-width="1.6"/></svg>', /* XP 預設西洋棋頭像近似 */
 power:'<svg viewBox="0 0 48 48"><rect x="5" y="5" width="38" height="38" rx="7" fill="#d64a2c"/><path d="M24 12v13" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><path d="M15.5 17a12 12 0 1 0 17 0" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/></svg>',
 logoff:'<svg viewBox="0 0 48 48"><rect x="5" y="5" width="38" height="38" rx="7" fill="#f2b33c"/><path d="M14 24h17M25 15l9 9-9 9" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 shield:'<svg viewBox="0 0 48 48"><path d="M24 4l16 6v12c0 11-7 18.4-16 22C15 40.4 8 33 8 22V10Z" fill="#3f9e2c" stroke="#fff" stroke-width="2.4"/><path d="M16.5 24.5l5.5 5.5 10-11" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 volume:'<svg viewBox="0 0 48 48"><path d="M8 19h7l11-9v28L15 29H8Z" fill="#fff"/><path d="M31 17a10 10 0 0 1 0 14M35 13a16 16 0 0 1 0 22" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>',
 trayNet:'<svg viewBox="0 0 48 48"><rect x="7" y="10" width="15" height="12" rx="2" fill="#cfe8ff" stroke="#fff"/><rect x="26" y="26" width="15" height="12" rx="2" fill="#cfe8ff" stroke="#fff"/><path d="M22 16h10v10" fill="none" stroke="#fff" stroke-width="3"/></svg>',
 desktop:'<svg viewBox="0 0 48 48"><rect x="6" y="8" width="36" height="26" rx="3" fill="#2f7fe0" stroke="#fff"/><path d="M6 28c8-6 15-7 23-4 5 2 9 2 13 0v10H6Z" fill="#5da90c"/><path d="M18 40h12" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>',
 panda:'<svg viewBox="0 0 48 48"><rect x="2.5" y="2.5" width="43" height="43" rx="4" fill="#fff" stroke="#c8c8c8"/><path d="M24 26V9.5M19.5 26.5 16 11M28.5 26.5 32 11" stroke="#8a5a2b" stroke-width="2.1" stroke-linecap="round"/><circle cx="15.8" cy="9.8" r="1.9" fill="#d62b2b"/><circle cx="24" cy="8.2" r="1.9" fill="#d62b2b"/><circle cx="32.2" cy="9.8" r="1.9" fill="#d62b2b"/><path d="M14.5 5.8c2 1.3-.5 2.6 1 3.9M24 3.8c2 1.3-.5 2.6 1 3.9M31.5 5.8c2 1.3-.5 2.6 1 3.9" fill="none" stroke="#b9c6d4" stroke-width="1.5" stroke-linecap="round"/><circle cx="13.5" cy="17.5" r="5.6" fill="#1a1a1a"/><circle cx="34.5" cy="17.5" r="5.6" fill="#1a1a1a"/><ellipse cx="24" cy="25" rx="13.6" ry="11.6" fill="#fff" stroke="#d8d8d8"/><ellipse cx="18.2" cy="23.6" rx="4" ry="5.2" fill="#1a1a1a" transform="rotate(-16 18.2 23.6)"/><ellipse cx="29.8" cy="23.6" rx="4" ry="5.2" fill="#1a1a1a" transform="rotate(16 29.8 23.6)"/><path d="M16.2 23.8c1.2 1.2 2.8 1.2 4 0M27.8 23.8c1.2 1.2 2.8 1.2 4 0" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="24" cy="29.6" rx="2.3" ry="1.6" fill="#1a1a1a"/><path d="M21.4 33.2c1.7 1.2 3.5 1.2 5.2 0" fill="none" stroke="#1a1a1a" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="24" cy="41.5" rx="12.5" ry="5" fill="#1a1a1a"/><ellipse cx="24" cy="39.8" rx="7.5" ry="4.6" fill="#fff"/><ellipse cx="18.6" cy="36.8" rx="4.8" ry="3.2" fill="#1a1a1a" transform="rotate(32 18.6 36.8)"/><ellipse cx="29.4" cy="36.8" rx="4.8" ry="3.2" fill="#1a1a1a" transform="rotate(-32 29.4 36.8)"/><path d="M20.8 37.5 17.6 28.5M24 38V27.5M27.2 37.5 30.4 28.5" stroke="#8a5a2b" stroke-width="2" stroke-linecap="round"/><circle cx="17.4" cy="27.2" r="1.7" fill="#d62b2b"/><circle cx="24" cy="26.2" r="1.7" fill="#d62b2b"/><circle cx="30.6" cy="27.2" r="1.7" fill="#d62b2b"/><ellipse cx="21.8" cy="35.6" rx="2.2" ry="3" fill="#1a1a1a" transform="rotate(18 21.8 35.6)"/><ellipse cx="26.2" cy="35.6" rx="2.2" ry="3" fill="#1a1a1a" transform="rotate(-18 26.2 35.6)"/></svg>',
 smash:'<img class="orig-icon" src="image/pic01.png" alt="" width="32" height="32" draggable="false">', /* 原版 exe 圖示 (RT_ICON id1, 與 pic01 逐像素相同) */
 flag:'<svg viewBox="0 0 48 48"><path d="M6 11c6-3 12-1.8 17 .6V24c-5-2.4-11-3.6-17-.6Z" fill="#f65314"/><path d="M25 12c5 2.3 11 3.5 17 .5v12.4c-6 3-12 1.8-17-.5Z" fill="#7fba00"/><path d="M6 25.4c6-3 12-1.8 17 .6v12.4c-5-2.4-11-3.6-17-.6Z" fill="#00a1f1"/><path d="M25 26.4c5 2.3 11 3.5 17 .5v12.4c-6 3-12 1.8-17-.5Z" fill="#ffbb00"/><path d="M6 11c6-3 12-1.8 17 .6v3C18 12.4 12 11.4 6 14Z" fill="#fff" opacity=".35"/><path d="M25 12c5 2.3 11 3.5 17 .5v3c-6 2.8-12 1.8-17-.4Z" fill="#fff" opacity=".3"/></svg>',
};
const DLG={
 error:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#e33" stroke="#a00" stroke-width="2"/><path d="M16 16l16 16M32 16L16 32" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/></svg>',
 warn:'<svg viewBox="0 0 48 48"><path d="M24 5L45 42H3Z" fill="#ffd94a" stroke="#b8860b" stroke-width="2" stroke-linejoin="round"/><path d="M24 17v13" stroke="#111" stroke-width="4.6" stroke-linecap="round"/><circle cx="24" cy="36" r="2.8" fill="#111"/></svg>',
 info:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#2f7fe0" stroke="#1c4fc0" stroke-width="2"/><circle cx="24" cy="14" r="3.2" fill="#fff"/><path d="M24 21v15" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
 question:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#2f7fe0" stroke="#1c4fc0" stroke-width="2"/><path d="M18 17a6.5 6.5 0 1 1 8.6 6c-1.8.8-2.6 1.8-2.6 4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="35" r="2.8" fill="#fff"/></svg>'
};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 錯誤提示音：Web Audio 合成（新增，非原版） ---------- */
let actx=null;
function ding(kind){
  try{
    actx=actx||new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==='suspended')actx.resume();
    const notes=kind==='error'?[740,587]:kind==='warn'?[880,880]:[1046];
    notes.forEach((fr,i)=>{
      const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime+i*.13;
      o.type='sine';o.frequency.value=fr;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.015);
      g.gain.exponentialRampToValueAtTime(.0001,t+.34);
      o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.4);
    });
  }catch(e){}
}

/* ---------- XP 視窗管理 ---------- */
let zTop=10,winSeq=0;const windows=[];
function focusWin(w){
  windows.forEach(o=>o.el.classList.toggle('inactive',o!==w));
  windows.forEach(o=>o.taskBtn&&o.taskBtn.classList.toggle('active',o===w&&!w.el.classList.contains('minimized')));
  w.el.style.zIndex=++zTop;
}
function closeWin(w){
  const i=windows.indexOf(w);if(i<0)return;
  windows.splice(i,1);w.el.remove();if(w.taskBtn)w.taskBtn.remove();
  if(w.onClose)w.onClose();
}
function createWindow(o){
  const el=document.createElement('div');
  el.className='xpwin';el.dataset.kind=o.kind||'win';
  const W=Math.min(o.width||380,innerWidth*.94);
  el.style.width=W+'px';
  const cascade=(windows.length%6)*26;
  const x=o.x!=null?o.x:Math.max(8,(deskEl.clientWidth-W)/2+cascade-40);
  const y=o.y!=null?o.y:Math.max(8,(deskEl.clientHeight-(o.height||230))/2+cascade-30);
  el.style.left=Math.min(x,Math.max(0,deskEl.clientWidth-W-4))+'px';
  el.style.top=Math.min(y,Math.max(0,deskEl.clientHeight-70))+'px';
  const isDlg=o.kind==='error'||o.dialog;
  el.innerHTML=
    `<div class="titlebar">${(pandaInfected&&o.icon!=='panda')?IC.panda:(IC[o.icon]||IC.file)}<span class="ttl">${esc(o.title)}</span>
       <span class="winbtns">${isDlg?'':'<button type="button" data-b="min" title="最小化"><svg viewBox="0 0 12 12"><rect x="2" y="8.6" width="8" height="2.4" fill="#fff"/></svg></button><button type="button" data-b="max" title="最大化"><svg viewBox="0 0 12 12"><rect x="2.2" y="2.2" width="7.6" height="7.6" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M2.2 4.4h7.6" stroke="#fff" stroke-width="1.6"/></svg></button>'}<button type="button" data-b="x" class="x" title="關閉"><svg viewBox="0 0 12 12"><path d="M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg></button></span></div>
     ${o.menubar?`<div class="menubar">${o.menubar}</div>`:''}
     ${o.addrbar?`<div class="addrbar"><span class="addr-lab">位址(D)</span><span class="addr">${IC[o.icon]||IC.folder}<span>${esc(o.addrbar)}</span><i class="addr-drop"></i></span><span class="addr-go">移至</span></div>`:''}
     <div class="body">${o.body||''}</div>
     <div class="crack"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 50L18 8M50 50L84 14M50 50L96 58M50 50L66 96M50 50L24 92M50 50L4 46M34 30L12 34M68 32l18-4M62 72l16 12M36 70L16 82" stroke="rgba(20,20,20,.75)" stroke-width="1.1" fill="none"/></svg></div>
     ${o.statusbar?`<div class="statusbar">${esc(o.statusbar)}</div>`:''}
     ${o.buttons&&o.buttons.length?'<div class="btnrow"></div>':''}`;
  winLayer.appendChild(el);
  const w={id:++winSeq,el,title:o.title,kind:o.kind||'win',hp:o.hp||7,hpMax:o.hp||7,lastHit:0,onClose:o.onClose,taskBtn:null,crack:el.querySelector('.crack')}; /* Step10: crack 快取, 命中時不再 querySelector */
  windows.push(w);
  /* 工作列按鈕 */
  const tb=document.createElement('button');
  tb.type='button';tb.className='taskbtn';tb.title=o.title;
  tb.innerHTML=`${(pandaInfected&&o.icon!=='panda')?IC.panda:(IC[o.icon]||IC.file)}<span>${esc(o.title)}</span>`; /* Step14: 感染中新視窗圖示也變熊貓 */
  tb.onclick=()=>{
    if(el.classList.contains('minimized')){el.classList.remove('minimized');focusWin(w)}
    else if(el.classList.contains('inactive'))focusWin(w);
    else{el.classList.add('minimized');tb.classList.remove('active')}
  };
  tb.addEventListener('contextmenu',e=>{ /* Step11: 工作列按鈕右鍵 = XP 系統選單 */
    e.preventDefault();e.stopPropagation();
    const min=el.classList.contains('minimized'),max=el.classList.contains('maxed');
    showCtxMenu(e.clientX,e.clientY,[
      ['還原(R)',()=>{el.classList.remove('minimized','maxed');focusWin(w)},!min&&!max,{bold:min}],
      ['移動(M)',null,1],['大小(S)',null,1],
      ['最小化(N)',()=>{el.classList.add('minimized');tb.classList.remove('active')},min||isDlg],
      ['最大化(X)',()=>{el.classList.remove('minimized');el.classList.add('maxed');focusWin(w)},max||isDlg],'-',
      ['關閉(C)',()=>closeWin(w),0,{shortcut:'Alt+F4'}]]);
  });
  $x('tasks').appendChild(tb);w.taskBtn=tb;
  /* 按鈕列 */
  const brow=el.querySelector('.btnrow');
  if(brow)(o.buttons||[]).forEach(b=>{
    const btn=document.createElement('button');
    btn.type='button';btn.className='xbtn'+(b.def?' default':'');btn.textContent=b.label;
    btn.addEventListener('pointerdown',e=>e.stopPropagation());
    btn.onclick=()=>{if(b.action)b.action(()=>closeWin(w));else closeWin(w)};
    brow.appendChild(btn);
  });
  /* 標題列按鈕 + 拖曳（不觸發工具） */
  const bar=el.querySelector('.titlebar');
  bar.addEventListener('pointerdown',e=>{
    e.stopPropagation();focusWin(w);
    if(e.target.closest('button')||el.classList.contains('maxed'))return;
    const sx=e.clientX-el.offsetLeft,sy=e.clientY-el.offsetTop;
    const maxX=deskEl.clientWidth-60,maxY=deskEl.clientHeight-34; /* Step10: 拖曳中不讀 layout, pointermove 合併到 rAF 一幀一次 */
    let dragEv=null,dragRaf=0;
    const applyDrag=()=>{dragRaf=0;if(!dragEv)return;
      el.style.left=Math.max(-W+70,Math.min(maxX,dragEv.clientX-sx))+'px';
      el.style.top=Math.max(0,Math.min(maxY,dragEv.clientY-sy))+'px';};
    const mv=ev=>{dragEv=ev;if(!dragRaf)dragRaf=requestAnimationFrame(applyDrag)};
    const up2=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up2);
      if(dragRaf)cancelAnimationFrame(dragRaf);applyDrag()};
    addEventListener('pointermove',mv);addEventListener('pointerup',up2);
  });
  if(!isDlg)bar.addEventListener('dblclick',e=>{if(!e.target.closest('button'))el.classList.toggle('maxed')});
  bar.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();showCtxMenu(e.clientX,e.clientY,[
    ['還原(R)',()=>{el.classList.remove('maxed','minimized');focusWin(w)},!el.classList.contains('maxed')&&!el.classList.contains('minimized')],
    ['移動(M)',null,1],['大小(S)',null,1],
    ['最小化(N)',()=>{el.classList.add('minimized');tb.classList.remove('active')},isDlg],
    ['最大化(X)',()=>el.classList.add('maxed'),isDlg||el.classList.contains('maxed')],'-',
    ['關閉(C)',()=>closeWin(w),0,{shortcut:'Alt+F4'}]])});
  el.querySelectorAll('.winbtns button').forEach(b=>{
    b.addEventListener('pointerdown',e=>e.stopPropagation());
    b.onclick=()=>{
      if(b.dataset.b==='x')closeWin(w);
      else if(b.dataset.b==='min'){el.classList.add('minimized');tb.classList.remove('active')}
      else{el.classList.toggle('maxed');b.title=el.classList.contains('maxed')?'還原':'最大化'}
    };
  });
  el.addEventListener('pointerdown',()=>focusWin(w));
  focusWin(w);
  return w;
}
function openCount(kind){return windows.filter(w=>w.kind===kind).length}

/* ---------- 各種 Windows 錯誤視窗（Step 6 新增） ---------- */
const ERRORS={
 general:{title:'錯誤',icon:'error',msg:'發生未預期的錯誤。<br><br>應用程式無法完成您要求的操作。請關閉所有程式，然後重新啟動電腦。',
   buttons:[{label:'確定',def:1},{label:'詳細資料',chain:'memory'}]},
 critical:{title:'嚴重錯誤',icon:'error',msg:'系統發生嚴重錯誤，Windows 必須重新啟動。<br><br>錯誤代碼：0x80070005（存取被拒）',
   buttons:[{label:'中止'},{label:'重試',chain:'critical'},{label:'忽略',chain:'warn'}]},
 warn:{title:'警告',icon:'warn',msg:'您確定要繼續嗎？<br><br>這個操作可能會造成系統不穩定，或遺失尚未儲存的資料。',
   buttons:[{label:'確定',def:1,chain:'general'},{label:'取消'}]},
 info:{title:'資訊',icon:'info',msg:'操作已完成。<br><br>沒有發現任何問題（大概）。',
   buttons:[{label:'確定',def:1}]},
 notrespond:{title:'程式沒有回應',icon:'warn',msg:'<b>Desktop Games</b> 沒有回應。<br><br>如果您關閉程式，可能會遺失尚未儲存的資訊。您要傳送錯誤報告給 Microsoft 嗎？',
   buttons:[{label:'傳送錯誤報告',chain:'sent'},{label:'不傳送'}]},
 sent:{title:'錯誤報告',icon:'info',msg:'感謝您傳送錯誤報告。<br><br>我們會盡快處理這個問題（不會）。',
   buttons:[{label:'關閉',def:1}]},
 notfound:{title:'找不到檔案',icon:'error',msg:'Windows 找不到檔案「<b>system32.dll</b>」。請確定您輸入的名稱正確後，再試一次。<br><br>若要搜尋檔案，請按「開始」按鈕，然後按「搜尋」。',
   buttons:[{label:'確定',def:1}]},
 dll:{title:'遺失 DLL',icon:'error',msg:'無法啟動程式，因為電腦中遺失 <b>MSVCR71.dll</b>。請嘗試重新安裝程式以修正這個問題。',
   buttons:[{label:'確定',def:1,chain:'general'}]},
 memory:{title:'記憶體不足',icon:'warn',msg:'您的系統虛擬記憶體不足。Windows 正在增加虛擬記憶體分頁檔的大小。<br><br>在這個過程中，某些應用程式的記憶體要求可能會被拒絕。',
   buttons:[{label:'確定',def:1,chain:'critical'}]},
 disk:{title:'磁碟空間不足',icon:'warn',msg:'您在「本機磁碟 (C:)」的磁碟空間不足。<br><br>請刪除不需要的檔案，或執行「磁碟清理」來釋放空間。',
   buttons:[{label:'清理磁碟',chain:'info'},{label:'取消'}]},
 access:{title:'無法存取',icon:'error',msg:'無法存取 C:\\WINDOWS\\system32。<br><br>存取被拒。您可能沒有使用這個網路資源的權限。',
   buttons:[{label:'確定',def:1}]},
 network:{title:'網路連線失敗',icon:'error',msg:'無法連線到網際網路。<br><br>請檢查網路纜線是否插好，或連絡您的系統管理員。錯誤 678：遠端電腦沒有回應。',
   buttons:[{label:'重試',def:1,chain:'network'},{label:'取消'}]},
 explorer:{title:'explorer.exe - 應用程式錯誤',icon:'error',msg:'<b>explorer.exe</b> 發生問題，必須關閉。謹此致歉。<br><br>如果您正在進行中的工作，資訊可能會遺失。',
   buttons:[{label:'傳送錯誤報告',chain:'sent'},{label:'不傳送',chain:'critical'}]},
 question:{title:'確認',icon:'question',msg:'您確定要刪除這個項目嗎？<br><br>刪除後將無法復原（其實可以去資源回收筒找）。',
   buttons:[{label:'是',def:1,chain:'info'},{label:'否'}]}
};
function showError(id,depth){
  depth=depth||0;
  if(depth>=3){triggerBSOD('error-chain');return null} /* 連鎖到最後 → 藍屏 */
  const def=ERRORS[id]||ERRORS.general;
  if(openCount('error')>=6){const old=windows.find(w=>w.kind==='error');if(old)closeWin(old)}
  ding(def.icon==='error'?'error':def.icon==='warn'?'warn':'info');
  return createWindow({
    title:def.title,icon:'exe',kind:'error',width:400,
    body:`<div class="row"><div class="dlgicon">${DLG[def.icon]}</div><div>${def.msg}</div></div>`,
    buttons:def.buttons.map(b=>({label:b.label,def:b.def,action:close=>{close();if(b.chain)showError(b.chain,depth+1)}}))
  });
}
const RANDOM_ERRORS=['general','critical','warn','notrespond','notfound','dll','memory','disk','access','network','explorer'];

/* ---------- 一般 XP 視窗內容 ---------- */
function folderWin(title,icon,addr,items,extra){
  const width=560;
  /* Step15 假熊貓燒香症狀: .gho 備份被刪除、.exe/.html 圖示變熊貓 */
  const view=pandaInfected?items.filter(it=>!/\.gho$/i.test(it.name)):items;
  const deleted=pandaInfected?items.filter(it=>/\.gho$/i.test(it.name)):[];
  const iconOf=it=>(pandaInfected&&/\.(exe|com|pif|scr|html|htm|asp|php)$/i.test(it.name))?IC.panda:(IC[it.icon]||IC.file);
  const w=createWindow({title,icon,kind:'win',width,menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>我的最愛(A)</span><span>工具(T)</span><span>說明(H)</span>',
    addrbar:addr,statusbar:view.length+' 個物件'+(deleted.length?'（'+deleted.map(d=>d.name).join('、')+' 已被病毒刪除）':''),
    body:`<div class="toolbar"><span class="tb-back">上一頁</span><span class="tb-fwd">下一頁</span><span class="tb-up">上一層</span><i class="tb-sep"></i><span class="tb-search">搜尋</span><span class="tb-folders">資料夾</span></div><div class="explorer"><div class="taskpane">
      <div class="tp-box"><div class="tp-head">檔案和資料夾工作</div><div class="tp-body"><a>建立新資料夾</a><a>發佈這個資料夾到 Web</a><a>共用這個資料夾</a></div></div>
      <div class="tp-box"><div class="tp-head">其他位置</div><div class="tp-body"><a>我的文件</a><a>共用文件</a><a>我的電腦</a><a>網路上的芳鄰</a></div></div>
      <div class="tp-box"><div class="tp-head">詳細資料</div><div class="tp-body">${esc(title)}<br><small>${view.length} 個物件</small></div></div>
    </div><div class="files">${view.map(it=>`<div class="fileitem" data-i="${items.indexOf(it)}">${iconOf(it)}<div>${esc(it.name)}</div></div>`).join('')}</div></div>${extra||''}`});
  const openItem=it=>{
    if(pandaInfected&&/\.(exe|com|pif|scr)$/i.test(it.name))return appFail(it.name);
    if(it.action)it.action();else showError(it.err||'notfound');
  };
  w.el.querySelectorAll('.fileitem').forEach(el=>{
    el.addEventListener('pointerdown',e=>{e.stopPropagation();w.el.querySelectorAll('.fileitem').forEach(o=>o.classList.toggle('sel',o===el));
      if(e.pointerType==='touch')openItem(items[+el.dataset.i])}); /* Step13: 手機單點開啟檔案 */
    el.addEventListener('dblclick',()=>openItem(items[+el.dataset.i]));
  });
  wireExplorer(w,items);
  return w;
}
function wireExplorer(w,items){
  const nav={'我的文件':()=>DESK_ICONS[0].open(),'我的電腦':openMyComputer,'網路上的芳鄰':openNetwork,'控制台':openControl,'共用文件':()=>DESK_ICONS[0].open()};
  w.el.querySelectorAll('.taskpane a').forEach(a=>{
    a.addEventListener('pointerdown',e=>e.stopPropagation());
    a.onclick=()=>{const t=a.textContent.trim();
      if(nav[t])nav[t]();
      else if(t==='建立新資料夾'){const files=w.el.querySelector('.files');const d=document.createElement('div');
        d.className='fileitem';d.innerHTML=IC.folder+'<div>新增資料夾</div>';files.appendChild(d)}
      else if(t==='檢視系統資訊')openSystemProps();
      else if(t==='新增或移除程式')openPrograms();
      else if(t==='變更設定')openControl();
      else showError('info')};
  });
  w.el.querySelectorAll('.toolbar span').forEach(sp=>{
    sp.style.cursor='pointer';
    sp.addEventListener('pointerdown',e=>e.stopPropagation());
    sp.onclick=()=>{const t=sp.textContent.trim();
      if(t==='上一頁'||t==='上一層')closeWin(w);
      else if(t==='搜尋')openSearch();
      else if(t==='資料夾'){const tp=w.el.querySelector('.taskpane');if(tp)tp.style.display=tp.style.display==='none'?'':'none'}
      else if(t==='重新整理'||t==='首頁')showError('network')};
  });
  w.el.querySelectorAll('.menubar span').forEach(sp=>{
    sp.style.cursor='pointer';
    sp.addEventListener('pointerdown',e=>e.stopPropagation());
    sp.onclick=e=>{const t=sp.textContent;
      const menus={'檔案':[['開啟(O)',null,1],['新增(N)',()=>showError('info')],'-',['關閉(C)',()=>closeWin(w)]],
        '編輯':[['全選(A)',null,1],['反向選擇(I)',null,1]],
        '檢視':[['縮圖(H)',null,1],['並排(M)',null,1],['圖示(N)',null,1],['清單(L)',null,1],['詳細資料(D)',null,1]],
        '我的最愛':[['新增到我的最愛(A)...',()=>showError('info')]],
        '工具':[['對應網路磁碟機(M)...',()=>showError('network')],['資料夾選項(O)...',()=>showError('info')]],
        '說明':[['說明及支援中心(H)',()=>showError('info')],['關於 Windows(A)',openSystemProps]]};
      const key=Object.keys(menus).find(k=>t.startsWith(k));
      if(key)showCtxMenu(e.clientX,e.clientY+18,menus[key])};
  });
}
function openSearch(){
  const w=createWindow({title:'搜尋結果',icon:'search',kind:'win',width:440,addrbar:'搜尋',
    body:`<div style="background:#fff;padding:14px;min-height:170px"><b>您要搜尋什麼？</b><br><br>
    <a class="xp-link">圖片、音樂或視訊</a><br><a class="xp-link">文件（文字處理、試算表等）</a><br>
    <a class="xp-link">所有檔案和資料夾</a><br><a class="xp-link">電腦或人員</a><br><br>
    <label>檔案名稱： <input type="text" placeholder="例如 *.exe"></label></div>`,
    buttons:[{label:'搜尋',def:1,action:c=>{c();showError('notfound')}},{label:'取消'}]});
  return w;
}
function openMyComputer(){
  const inf=pandaInfected;
  const drive=(letter,free,total,pct)=>`<div class="drive fileitem" style="width:150px"><span style="width:38px;height:38px;display:block;margin:0 auto 3px">${IC.drive}</span><div>本機磁碟 (${letter}:)<br><small>${free} / ${total}</small></div><div class="cap"><i style="width:${pct}%"></i></div></div>`;
  const w=createWindow({title:'我的電腦',icon:'computer',kind:'win',width:560,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>我的最愛(A)</span><span>工具(T)</span><span>說明(H)</span>',addrbar:'我的電腦',
    statusbar:'4 個物件',
    body:`<div class="toolbar"><span class="tb-back">上一頁</span><span class="tb-fwd">下一頁</span><span class="tb-up">上一層</span><i class="tb-sep"></i><span class="tb-search">搜尋</span><span class="tb-folders">資料夾</span></div>
    <div class="explorer"><div class="taskpane">
      <div class="tp-box"><div class="tp-head">系統工作</div><div class="tp-body"><a>檢視系統資訊</a><a>新增或移除程式</a><a>變更設定</a></div></div>
      <div class="tp-box"><div class="tp-head">其他位置</div><div class="tp-body"><a>網路上的芳鄰</a><a>我的文件</a><a>共用文件</a><a>控制台</a></div></div>
      <div class="tp-box"><div class="tp-head">詳細資料</div><div class="tp-body">我的電腦<br><small>系統資料夾</small></div></div>
    </div><div class="files" style="align-content:flex-start">
      <div class="drive-group">硬碟機</div>
      ${drive('C','可用空間 128 MB','總計 40.0 GB',97)}
      ${drive('D','可用空間 12.4 GB','總計 40.0 GB',69)}
      <div class="drive-group">卸除式存放裝置</div>
      <div class="fileitem" style="width:150px"><span style="width:38px;height:38px;display:block;margin:0 auto 3px">${IC.drive}</span><div>CD 光碟機 (E:)</div></div>
      ${inf?`<div class="panda-note" style="flex:1 1 100%">⚠ 各磁碟根目錄發現隱藏檔 <b>autorun.inf</b> 與 <b>setup.exe</b>（雙擊磁碟機將觸發病毒）；<b>系統備份.gho 已被刪除</b>，無法用 Ghost 還原。</div>`:`<div class="panda-note ok" style="flex:1 1 100%">系統備份：C:\\系統備份.gho（Ghost 映像檔）存在。</div>`}
    </div></div>`});
  wireExplorer(w,[]);
  w.el.querySelectorAll('.drive').forEach(d=>{
    if(!inf)d.addEventListener('dblclick',()=>folderWin('本機磁碟','drive','C:\\',[
      {name:'WINDOWS',icon:'folder',err:'access'},{name:'Program Files',icon:'folder',err:'access'},
      {name:'Documents and Settings',icon:'folder',err:'access'},{name:'系統備份.gho',icon:'drive',err:'info'}]));
  });
  if(inf)w.el.querySelectorAll('.drive').forEach(d=>{
    d.style.cursor='pointer';d.title='雙擊開啟磁碟機';
    d.addEventListener('dblclick',()=>createWindow({title:'本機磁碟',icon:'panda',dialog:true,width:380,
      body:`<div class="row"><div class="dlgicon">${IC.panda}</div><div>無法正常開啟磁碟機。<br><br>根目錄的 <b>autorun.inf</b> 指向 <b>setup.exe</b>，雙擊只會再次執行「熊貓燒香」病毒。</div></div>`,
      buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'取消'}]}));
  });
  return w;
}
function openIE(){
  if(pandaInfected)return createWindow({title:'熊貓燒香 - Microsoft Internet Explorer',icon:'ie',kind:'win',width:520,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>我的最愛(A)</span><span>工具(T)</span><span>說明(H)</span>',
    addrbar:'http://www.xiongmaoshaoxiang.example/',
    body:`<div class="iepage"><h2>🐼 熊貓燒香</h2>
      <p>本機網頁檔案（.html / .htm / .asp / .php）已被插入惡意 <b>iframe</b> 程式碼，瀏覽時會自動連到病毒網站下載木馬。</p>
      <div class="panda-note">⚠ 背景正在點擊付費廣告網頁（殭屍網路流量變現）…<br>⚠ 偵測到遊戲 / 即時通訊帳號登入異常（假警告，未傳送任何資料）。</div>
      <p><small>（假病毒模擬：沒有真的連線或竊取帳號）</small></p></div>`});
  const w=createWindow({title:'無法顯示網頁 - Microsoft Internet Explorer',icon:'ie',kind:'win',width:520,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>我的最愛(A)</span><span>工具(T)</span><span>說明(H)</span>',
    addrbar:'http://www.microsoft.com/windowsxp/',
    body:`<div class="toolbar ie-toolbar"><span class="tb-back">上一頁</span><span class="tb-fwd">下一頁</span><span>停止</span><span>重新整理</span><span>首頁</span><i class="tb-sep"></i><span class="tb-search">搜尋</span><span>我的最愛</span><span>記錄</span></div><div class="iepage"><h2>無法顯示網頁</h2>
      <p>您要找的網頁目前無法使用。網站可能遇到技術問題，或您需要調整瀏覽器設定。</p>
      <p>請嘗試下列方法：</p>
      <p>· 按一下 <a href="#" data-act="refresh">重新整理</a> 按鈕，或稍後再試。</p>
      <p>· 檢查網際網路連線設定。</p>
      <p><small>找不到伺服器或 DNS 錯誤<br>Internet Explorer</small></p></div>`});
  const a=w.el.querySelector('[data-act=refresh]');
  if(a){a.addEventListener('pointerdown',e=>e.stopPropagation());a.onclick=e=>{e.preventDefault();showError('network')}}
  return w;
}
function openNotepad(){
  const w=createWindow({title:'未命名 - 記事本',icon:'notepad',kind:'win',width:460,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>格式(O)</span><span>檢視(V)</span><span>說明(H)</span>',
    body:`<textarea placeholder="在這裡打字…（破壞桌面時別忘了存檔）"></textarea>`});
  w.el.querySelector('textarea').addEventListener('pointerdown',e=>e.stopPropagation());
  return w;
}
function openPaint(){
  const w=createWindow({title:'未命名 - 小畫家',icon:'paint',kind:'win',width:460,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>影像(I)</span><span>色彩(C)</span><span>說明(H)</span>',
    body:`<canvas width="420" height="240" style="background:#fff;border:1px solid #999;width:100%;touch-action:none;cursor:crosshair"></canvas>`});
  const cv=w.el.querySelector('canvas'),ctx=cv.getContext('2d');let drawing=false;
  cv.addEventListener('pointerdown',e=>{e.stopPropagation();drawing=true;const r=cv.getBoundingClientRect();ctx.beginPath();ctx.moveTo((e.clientX-r.left)*420/r.width,(e.clientY-r.top)*240/r.height)});
  cv.addEventListener('pointermove',e=>{if(!drawing)return;const r=cv.getBoundingClientRect();ctx.lineTo((e.clientX-r.left)*420/r.width,(e.clientY-r.top)*240/r.height);ctx.strokeStyle='#245edb';ctx.lineWidth=2.4;ctx.stroke()});
  addEventListener('pointerup',()=>drawing=false);
  return w;
}
/* Step19: 更多可點開的 XP 假系統視窗 */
function openDisplayProps(){
  const w=createWindow({title:'顯示 內容',icon:'control',kind:'win',dialog:1,width:420,
    body:`<div class="tabs"><span class="tab">主題</span><span class="tab sel">桌面</span><span class="tab">螢幕保護裝置</span><span class="tab">外觀</span><span class="tab">設定值</span></div>
    <div class="tabpage"><b>背景(B)：</b><div class="wp-list">
      <button type="button" data-wp="bliss">Bliss</button>
      <button type="button" data-wp="#3a6ea5">Windows XP 藍</button>
      <button type="button" data-wp="#245edb">Luna 藍</button>
      <button type="button" data-wp="#2f6d04">草原綠</button>
      <button type="button" data-wp="#000000">（無）</button></div>
    <small>選背景後按「套用」立即換桌面。</small></div>`,
    buttons:[{label:'確定',def:1,action:c=>c()},{label:'取消'},{label:'套用(A)',action:()=>{}}]});
  let choice='bliss';
  w.el.querySelectorAll('[data-wp]').forEach(b=>b.onclick=()=>{choice=b.dataset.wp;
    w.el.querySelectorAll('[data-wp]').forEach(o=>o.classList.toggle('sel',o===b))});
  const apply=()=>{const bliss=document.getElementById('bliss');
    if(choice==='bliss'){bliss.style.display='';deskEl.style.background='#3a6ea5'}
    else{bliss.style.display='none';deskEl.style.background=choice}};
  w.el.querySelectorAll('.xbtn').forEach(b=>{if(b.textContent.includes('套用'))b.onclick=apply;
    if(b.textContent==='確定')b.addEventListener('click',apply)});
  return w;
}
function openSystemProps(){
  return createWindow({title:'系統 內容',icon:'computer',kind:'win',dialog:1,width:420,
    body:`<div class="tabs"><span class="tab sel">一般</span><span class="tab">電腦名稱</span><span class="tab">硬體</span><span class="tab">進階</span></div>
    <div class="tabpage"><b>Microsoft Windows XP</b><br>Professional<br>版本 2002<br>Service Pack 3<br><br>
    <b>註冊到：</b><br>user<br><br><b>電腦：</b><br>Intel(R) Pentium(R) 4 CPU 3.00GHz<br>3.00 GHz, 2.00 GB 的 RAM</div>`,
    buttons:[{label:'確定',def:1},{label:'取消'}]});
}
function openPrograms(){
  const apps=[['Desktop Games 螢幕破壞','12.4 MB'],['熊貓燒香.exe','31.7 MB'],['Internet Explorer','8.2 MB'],['Outlook Express','4.1 MB'],['Windows Media Player','9.6 MB'],['記事本','64 KB'],['小畫家','340 KB']];
  return createWindow({title:'新增或移除程式',icon:'control',kind:'win',width:480,addrbar:'控制台\\新增或移除程式',
    body:`<div style="background:#fff;padding:10px 12px;min-height:190px"><b>目前安裝的程式：</b>
    ${apps.map(a=>`<div class="prog-row"><span>${a[0]}</span><small>${a[1]}</small><button type="button" class="xbtn prog-rm">移除</button></div>`).join('')}</div>`});
}
function openNetConn(){
  return createWindow({title:'網路連線',icon:'network',kind:'win',width:460,addrbar:'控制台\\網路連線',
    body:`<div class="files" style="min-height:150px">
      <div class="fileitem">${IC.network}<div>區域連線<br><small>已連線</small></div></div>
      <div class="fileitem">${IC.network}<div>1394 連線<br><small>已停用</small></div></div></div>`});
}
function openUserAccounts(){
  return createWindow({title:'使用者帳戶',icon:'user',kind:'win',width:460,addrbar:'控制台\\使用者帳戶',
    body:`<div style="background:#fff;padding:14px;min-height:170px"><b>挑選一項工作…</b><br><br>
    <a class="xp-link">變更帳戶</a><br><a class="xp-link">建立新帳戶</a><br><a class="xp-link">變更使用者登入或登出方式</a><br><br>
    <b>或挑選要變更的帳戶</b><br><br><span class="avatar-sm">${IC.user}</span> <b>user</b><br><small>電腦系統管理員</small></div>`});
}
function openDateTime(){
  const n=new Date();
  return createWindow({title:'日期和時間 內容',icon:'control',kind:'win',dialog:1,width:400,
    body:`<div class="tabs"><span class="tab sel">日期及時間</span><span class="tab">時區</span></div>
    <div class="tabpage" style="text-align:center"><div style="font-size:15px;font-weight:700">${n.getFullYear()} 年 ${n.getMonth()+1} 月</div>
    <div class="cal">${Array.from({length:31},(_,i)=>`<span class="${i+1===n.getDate()?'today':''}">${i+1}</span>`).join('')}</div>
    <div style="font-size:16px;margin-top:8px">${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}:${String(n.getSeconds()).padStart(2,'0')}</div></div>`,
    buttons:[{label:'確定',def:1},{label:'取消'}]});
}
function openSoundProps(){
  return createWindow({title:'音效及音訊裝置 內容',icon:'volume',kind:'win',dialog:1,width:400,
    body:`<div class="tabs"><span class="tab sel">音量</span><span class="tab">音效</span><span class="tab">音訊</span></div>
    <div class="tabpage"><b>裝置音量</b><br><input type="range" min="0" max="100" value="70" style="width:100%">
    <label><input type="checkbox"> 靜音(M)</label><br><br><small>音效配置：Windows 預設</small></div>`,
    buttons:[{label:'確定',def:1},{label:'取消'}]});
}
function openPrinters(){
  return createWindow({title:'印表機和傳真',icon:'control',kind:'win',width:460,addrbar:'控制台\\印表機和傳真',
    body:`<div class="files" style="min-height:150px"><div class="fileitem">${IC.file}<div>Microsoft XPS<br>Document Writer</div></div>
    <div class="fileitem">${IC.exe}<div>新增印表機</div></div></div>`});
}
function openCalendarPop(){
  const n=new Date();
  return createWindow({title:'日期和時間',icon:'control',kind:'win',dialog:1,width:300,
    body:`<div style="text-align:center"><b>${n.getFullYear()} 年 ${n.getMonth()+1} 月 ${n.getDate()} 日</b>
    <div class="cal">${Array.from({length:31},(_,i)=>`<span class="${i+1===n.getDate()?'today':''}">${i+1}</span>`).join('')}</div></div>`,
    buttons:[{label:'確定',def:1}]});
}
function openControl(){
  const items=[['顯示',openDisplayProps],['系統',openSystemProps],['新增或移除程式',openPrograms],['網路連線',openNetConn],['使用者帳戶',openUserAccounts],['日期和時間',openDateTime],['音效及音訊裝置',openSoundProps],['印表機和傳真',openPrinters]];
  const w=createWindow({title:'控制台',icon:'control',kind:'win',width:470,addrbar:'控制台',
    body:`<div class="cpl">${items.map((it,i)=>`<div class="fileitem" data-i="${i}">${IC.control}<div>${it[0]}</div></div>`).join('')}</div>`});
  w.el.querySelectorAll('.fileitem').forEach(el=>{
    el.addEventListener('pointerdown',e=>e.stopPropagation());
    el.addEventListener('dblclick',()=>items[+el.dataset.i][1]());
    el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')items[+el.dataset.i][1]()});
  });
  return w;
}
function openRun(){
  const w=createWindow({title:'執行',icon:'run',kind:'win',dialog:1,width:400,
    body:`<div class="row"><div class="dlgicon">${IC.run}</div><div style="flex:1">輸入程式、資料夾、文件或網際網路資源的名稱，Windows 將會開啟它。<br><br><label>開啟(O)： <input type="text" id="runInput" placeholder="例如 notepad / regedit / taskmgr / cmd"></label></div></div>`,
    buttons:[{label:'確定',def:1,action:close=>{
      const v=(w.el.querySelector('#runInput').value||'').trim().toLowerCase();close();
      if(v==='bsod'||v==='crash')triggerBSOD('run');
      else if(v==='notepad')openNotepad();
      else if(v==='mspaint'||v==='paint')openPaint();
      else if(v==='iexplore'||v==='ie')openIE();
      else if(v==='explorer')openMyComputer();
      else if(v==='regedit')openRegedit();
      else if(v==='taskmgr')openTaskManager();
      else if(v==='cmd')createWindow({title:'C:\\WINDOWS\\system32\\cmd.exe',icon:'run',kind:'win',width:480,
        body:'<div style="background:#000;color:#ddd;font-family:Consolas,monospace;padding:12px;min-height:170px;line-height:1.7">Microsoft Windows XP [版本 5.1.2600]<br>(C) Copyright 1985-2001 Microsoft Corp.<br><br>C:\\Documents and Settings\\user&gt;_</div>'});
      else showError('notfound');
    }},{label:'取消'}]});
  const inp=w.el.querySelector('#runInput');
  inp.addEventListener('pointerdown',e=>e.stopPropagation());
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')w.el.querySelector('.xbtn.default').click()});
  setTimeout(()=>inp.focus(),60);
  return w;
}
/* 經典 XP 關閉電腦對話框: 全桌面灰暗化 + 藍色漸層框 + 三大圖示鈕 */
function openShutdown(){
  closeCtxMenu();
  const ov=document.createElement('div');ov.id='shutdownOv';
  ov.innerHTML=`<div class="sd-box"><div class="sd-head">關閉電腦</div>
    <div class="sd-body">
      <button type="button" data-s="standby"><span class="sd-ic standby">${IC.logoff}</span>待機(S)</button>
      <button type="button" data-s="off"><span class="sd-ic off">${IC.power}</span>關閉(U)</button>
      <button type="button" data-s="restart"><span class="sd-ic restart">${IC.flag}</span>重新啟動(R)</button>
    </div>
    <div class="sd-foot"><button type="button" class="xbtn" data-s="cancel">取消</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelectorAll('button').forEach(b=>{
    b.addEventListener('pointerdown',e=>e.stopPropagation());
    b.onclick=()=>{const m=b.dataset.s;ov.remove();
      if(m==='restart')bootSequence();
      else if(m==='off')showBootMessage('Windows 正在關機…','現在您可以放心關閉電腦了。點擊畫面重新開機');
      else if(m==='standby')showBootMessage('正在準備待機…','點擊畫面喚醒（將還原新桌面）');};
  });
}
/* ---------- 桌面圖示 ---------- */
const DESK_ICONS=[
 {name:'我的文件',icon:'docs',open:()=>folderWin('我的文件','docs','C:\\Documents and Settings\\user\\My Documents',[
   {name:'Bliss.jpg',icon:'pic',err:'info'},
   {name:'螢幕截圖.bmp',icon:'pic',err:'notfound'},
   {name:'報告.doc',icon:'file',err:'notrespond'},
   {name:'預算表.xls',icon:'file',err:'memory'},
   {name:'密碼.txt',icon:'notepad',action:openNotepad},
   {name:'setup.exe',icon:'exe',err:'dll'},
   {name:'系統備份.gho',icon:'drive',err:'info'},
   {name:'首頁.html',icon:'ie',action:openIE},
   {name:'遊戲.exe',icon:'exe',err:'dll'}])},
 {name:'我的電腦',icon:'computer',open:openMyComputer},
 {name:'網路上的芳鄰',icon:'network',open:openNetwork},
 {name:'資源回收筒',icon:'recycle',open:()=>folderWin('資源回收筒','recycle','資源回收筒',[
   {name:'舊報告.doc',icon:'file',err:'question'}],
   '<div style="padding:0 14px 12px;text-align:center"><button type="button" class="xbtn" id="emptyBin">清空資源回收筒</button></div>')},
 {name:'Internet Explorer',icon:'ie',open:openIE},
 {name:'螢幕破壞',icon:'smash',open:()=>{if(game().launchGame)game().launchGame()}}, /* Step9: 雙擊啟動 Desktop Games */
 {name:'熊貓燒香.exe',icon:'panda',open:()=>openPanda()} /* Step14: 假病毒 (模擬, 非真病毒) */
];
(function buildIcons(){
  const box=$x('icons');let lastTap={i:-1,t:0};
  DESK_ICONS.forEach((d,i)=>{
    const el=document.createElement('div');
    el.className='ic'+(d.icon==='smash'?' shortcut':'');el.dataset.i=i;el.title=d.name+'（雙擊/點按開啟）'; /* Step11: 啟動圖示加 XP 捷徑箭頭 */
    el.innerHTML=`${IC[d.icon]}<span>${esc(d.name)}</span>`;
    el.addEventListener('pointerdown',e=>{
      e.stopPropagation();closeStartMenu();closeToolPop();
      box.querySelectorAll('.ic').forEach(o=>o.classList.toggle('sel',o===el));
      const openGuarded=()=>{ /* Step15: 感染中程式失效 + 系統變慢 */
        if(pandaInfected&&!['熊貓燒香.exe','螢幕破壞','我的文件','我的電腦','網路上的芳鄰','Internet Explorer'].includes(d.name))return appFail(d.name);
        if(pandaInfected&&d.name!=='熊貓燒香.exe'){document.body.classList.add('panda-slow');
          setTimeout(()=>{document.body.classList.remove('panda-slow');d.open()},450);return null}
        return d.open();
      };
      if(e.pointerType==='touch'){ /* Step13: 手機單點開啟 (桌機維持雙擊) */
        const w=openGuarded();
        const eb=w&&w.el.querySelector('#emptyBin');
        if(eb){eb.addEventListener('pointerdown',ev=>ev.stopPropagation());eb.onclick=()=>showError('question')}
        return;
      }
      const now=performance.now();
      if(lastTap.i===i&&now-lastTap.t<480){lastTap={i:-1,t:0};const w=openGuarded();
        const eb=w&&w.el.querySelector('#emptyBin');
        if(eb){eb.addEventListener('pointerdown',ev=>ev.stopPropagation());eb.onclick=()=>showError('question')}}
      else lastTap={i,t:now};
    });
    el.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();
      box.querySelectorAll('.ic').forEach(o=>o.classList.toggle('sel',o===el));
      const items=[['開啟(O)',()=>d.open()],'-',['傳送到(N)',null,1],['建立捷徑(S)',()=>showError('info')],'-',['內容(R)',()=>showError('info')]];
      if(pandaInfected)items.splice(2,0,['使用防毒軟體清除病毒',()=>curePanda(true)],'-');
      showCtxMenu(e.clientX,e.clientY,items);});
    box.appendChild(el);
  });
  deskEl.addEventListener('pointerdown',e=>{
    if(e.target===deskEl||e.target.id==='bliss')box.querySelectorAll('.ic').forEach(o=>o.classList.remove('sel'));
  });
})();

/* ---------- Step14: 假熊貓燒香病毒 (純模擬, 只換圖示, 不碰真實檔案) ----------
   經典行為還原: 執行後所有程式圖示被換成熊貓燒香圖示。
   清除: 再開熊貓燒香.exe 對話框、任一圖示/桌面右鍵「使用防毒軟體清除病毒」、重開機。 */
function pandaTargets(){
  return [...document.querySelectorAll('#icons .ic, #quick button, #tasks .taskbtn, #gameTask, #startMenu .sm-item, #trayIcons > span')];
}
function swapToPanda(el){
  const ic=el.querySelector(':scope > svg, :scope > img');
  if(!ic||el.dataset.pandaOrig!==undefined)return false;
  el.dataset.pandaOrig=ic.outerHTML;
  const span=document.createElement('span');span.className='panda-ic';span.innerHTML=IC.panda;
  ic.replaceWith(span);el.classList.add('panda-pop');
  setTimeout(()=>el.classList.remove('panda-pop'),320);
  return true;
}
const pandaEvents={ad:0,account:0,bsod:0,appFail:0};
function appFail(name){
  pandaEvents.appFail++;
  return createWindow({title:name,icon:'panda',dialog:true,width:400,
    body:`<div class="row"><div class="dlgicon">${DLG.error}</div><div><b>${esc(name)}</b> 無法正常啟動。<br><br>執行檔已被「熊貓燒香」感染損壞，即使重新安裝也會很快再次被感染而失效。</div></div>`,
    buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'確定'}]});
}
function pandaAdPopup(){
  if(!pandaInfected)return;pandaEvents.ad++;
  const w=createWindow({title:'廣告 - Microsoft Internet Explorer',icon:'ie',kind:'win',width:340,
    body:`<div class="iepage" style="text-align:center"><h2>🐼 恭喜中獎！</h2><p>背景程式正在自動點擊付費廣告網頁…</p><p><small>（殭屍網路流量變現模擬，未真的連線）</small></p></div>`});
  w.el.classList.add('panda-ad');
}
function pandaAccountWarn(){
  if(!pandaInfected)return;pandaEvents.account++;
  createWindow({title:'帳號安全警告',icon:'panda',dialog:true,width:400,
    body:`<div class="row"><div class="dlgicon">${DLG.warn}</div><div>偵測到網路遊戲 / 即時通訊（QQ）帳號在異地登入。<br><br>部分變種會側錄竊取帳號密碼，請立即清除病毒並變更密碼。<br><small>（假警告模擬，未傳送任何資料）</small></div></div>`,
    buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'稍後再說'}]});
}
function forcePandaEvents(){pandaAdPopup();pandaAccountWarn()}
function infectPanda(){
  if(pandaInfected)return;pandaInfected=true;document.body.classList.add('infected');
  const targets=pandaTargets().filter(el=>!el.textContent.includes('熊貓燒香'));
  targets.forEach((el,i)=>pandaTimers.push(setTimeout(()=>swapToPanda(el),100+i*70)));
  pandaTimers.push(setTimeout(pandaAdPopup,15000));
  pandaTimers.push(setTimeout(pandaAccountWarn,22000));
  pandaTimers.push(setTimeout(()=>{if(pandaInfected){pandaEvents.bsod++;triggerBSOD('panda')}},40000));
  pandaTimers.push(setTimeout(()=>{
    createWindow({title:'熊貓燒香',icon:'panda',dialog:true,width:440,
      body:`<div class="row"><div class="dlgicon">${IC.panda}</div><div>您的電腦已感染「熊貓燒香」病毒！<ul class="panda-log">
        <li>所有 .exe 圖示被換成熊貓舉三炷香，程式無法正常啟動</li>
        <li>已刪除系統備份 <b>系統備份.gho</b>，無法 Ghost 還原</li>
        <li>已生成 <b>System32\\Drivers\\spoclsv.exe</b>，各磁碟根目錄寫入 <b>autorun.inf + setup.exe</b></li>
        <li>已強制關閉防毒軟體與防火牆</li>
        <li>已修改登錄檔：開機自動啟動、隱藏系統檔案</li>
        <li>正在區域網路掃描弱密碼擴散，網路流量暴增</li>
        <li>網頁檔被插入惡意 iframe，背景點擊廣告並竊取帳號</li>
        <li>系統變慢，稍後可能藍屏 / 自動重啟</li></ul>
        <small>(假病毒模擬，不會影響真實檔案)</small></div></div>`,
      buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'稍後再說'}]});
  },140+targets.length*70));
}
function curePanda(announce){
  pandaTimers.forEach(clearTimeout);pandaTimers=[];
  document.querySelectorAll('.panda-ad').forEach(el=>{const w=windows.find(o=>o.el===el);if(w)closeWin(w)});
  let n=0;
  document.querySelectorAll('[data-panda-orig]').forEach(el=>{
    const span=el.querySelector(':scope > .panda-ic');
    if(span){const tmp=document.createElement('div');tmp.innerHTML=el.dataset.pandaOrig;
      span.replaceWith(tmp.firstChild);n++}
    delete el.dataset.pandaOrig;
  });
  const was=pandaInfected;pandaInfected=false;document.body.classList.remove('infected','panda-slow');
  if(announce&&was)createWindow({title:'防毒軟體',icon:'shield',dialog:true,width:400,
    body:`<div class="row"><div class="dlgicon">${IC.shield}</div><div>掃描完成，已清除「熊貓燒香」病毒。<br><br>已還原 ${n} 個程式圖示、移除 spoclsv.exe 與 autorun.inf / setup.exe、修復登錄檔與防毒軟體。<br><small>（.gho 備份已被病毒刪除，無法還原）</small></div></div>`,
    buttons:[{label:'確定',def:1}]});
}
function openPanda(){
  if(!pandaInfected){infectPanda();return null}
  return createWindow({title:'熊貓燒香',icon:'panda',dialog:true,width:380,
    body:`<div class="row"><div class="dlgicon">${IC.panda}</div><div>「熊貓燒香」病毒正在執行中（spoclsv.exe）。<br><br>要使用防毒軟體清除它嗎？</div></div>`,
    buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'取消'}]});
}
function openNetwork(){
  const inf=pandaInfected;
  const pcs=['PC-01','PC-02','PC-03','PC-04','PC-05','PC-06'];
  return createWindow({title:'網路上的芳鄰',icon:'network',kind:'win',width:480,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>說明(H)</span>',addrbar:'網路上的芳鄰',
    statusbar:inf?'區域網路流量暴增，連線逾時':'6 台電腦',
    body:`<div class="files">${pcs.map(n=>`<div class="fileitem">${inf?IC.panda:IC.computer}<div>${n}${inf?'<br><small>已感染</small>':''}</div></div>`).join('')}</div>
      ${inf?`<div class="panda-note">⚠ 病毒正以弱密碼 / 空密碼掃描區域網路並複製自身，整個內網流量暴增、全面癱瘓。<div class="traffic"><i style="width:96%"></i></div><small>網路使用率 96%（假模擬）</small></div>`:`<div class="panda-note ok">區域網路連線正常。</div>`}`});
}
function openTaskManager(){
  const inf=pandaInfected;
  const rows=[['explorer.exe','user','02','18,420 K'],['Desktop Games.exe','user','05','24,108 K'],
    ...(inf?[['spoclsv.exe','SYSTEM','87','31,744 K'],['setup.exe','SYSTEM','06','12,300 K']]:[]),
    ['ctfmon.exe','user','00','3,912 K']];
  const w=createWindow({title:'Windows 工作管理員',icon:'exe',kind:'win',width:480,
    body:`<div style="background:#fff;padding:10px 12px;min-height:190px">
      <b>處理程序</b>　<small>CPU 使用率：${inf?'98%（系統極度緩慢）':'4%'}</small>
      <table class="taskmgr"><tr><th>映像名稱</th><th>使用者名稱</th><th>CPU</th><th>記憶體使用量</th></tr>
      ${rows.map(r=>`<tr${r[0]==='spoclsv.exe'?' class="virus"':''}><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</table>
      ${inf?'<div class="panda-note">⚠ 防毒軟體與防火牆行程已被強制終止。</div>':''}</div>`,
    buttons:inf?[{label:'結束 spoclsv.exe',action:c=>{c();createWindow({title:'Windows 工作管理員',icon:'panda',dialog:true,width:380,
      body:`<div class="row"><div class="dlgicon">${IC.panda}</div><div>spoclsv.exe 已自動重新啟動。<br><br>病毒會自我保護，結束行程無法清除，請使用防毒軟體。</div></div>`,
      buttons:[{label:'清除病毒',def:1,action:cc=>{cc();curePanda(true)}},{label:'確定'}]})}},{label:'關閉'}]
      :[{label:'關閉',def:1}]});
  return w;
}
function openRegedit(){
  const inf=pandaInfected;
  return createWindow({title:'登錄編輯程式',icon:'exe',kind:'win',width:520,
    menubar:'<span>檔案(F)</span><span>編輯(E)</span><span>檢視(V)</span><span>我的最愛(A)</span><span>說明(H)</span>',
    body:`<div style="background:#fff;padding:12px 14px;min-height:190px;font-family:Consolas,monospace;font-size:12px;line-height:1.8">
      HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run<br>
      ${inf?'&nbsp;&nbsp;"spoclsv" = "C:\\\\WINDOWS\\\\system32\\\\drivers\\\\spoclsv.exe"　<b style="color:#c00">← 病毒開機啟動項</b>':'&nbsp;&nbsp;（無異常啟動項）'}<br><br>
      HKEY_LOCAL_MACHINE\\...\\Explorer\\Advanced\\Folder\\Hidden\\SHOWALL<br>
      &nbsp;&nbsp;"CheckedValue" = dword:0000000${inf?'0　<b style="color:#c00">← 隱藏檔案無法顯示</b>':'1'}</div>`,
    buttons:inf?[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'關閉'}]:[{label:'關閉',def:1}]});
}

/* ---------- Step11: Desktop Games 工作列按鈕 (執行後出現, 右鍵可關閉) ---------- */
function activateGame(){ /* 桌面圖示/快速啟動/開始功能表共用: 未執行->啟動, 最小化->還原, 遊戲中->原版選單 */
  const g=game();
  if(g.isMinimized&&g.isMinimized()){g.restoreGame();return}
  if(g.getState()==='play')openToolPop();
  else if(g.launchGame)g.launchGame();
}
let gameTaskBtn=null,gameWasRunning=false;
function syncGameTask(){
  if(!gameTaskBtn)return;
  const g=game(),running=g.isRunning?g.isRunning():(g.getState()!=='desktop'&&g.getState()!=='quit');
  if(gameWasRunning&&!running){damageScore=0;totalDamage=0;bsodByDamage=false} /* Step12: 程式關閉, 損傷累積歸零 */
  gameWasRunning=running;
  const minimized=!!(g.isMinimized&&g.isMinimized());
  gameTaskBtn.hidden=!running;
  gameTaskBtn.classList.toggle('active',running&&!minimized);
  gameTaskBtn.title=minimized?'Desktop Games（已最小化，點一下還原）':'Desktop Games';
}
window.__xpSyncGameTask=syncGameTask; /* main.js setState/最小化/還原/關閉時呼叫 */
(function buildGameTask(){
  const b=document.createElement('button');
  b.type='button';b.id='gameTask';b.className='taskbtn game-task';b.hidden=true;
  b.innerHTML=`${IC.smash}<span>Desktop Games</span>`; /* 原版圖示 + 程式名, 同 XP 工作列按鈕 */
  b.onclick=()=>{if(lpFired){lpFired=false;return} /* 長按已開選單, 不觸發最小化 */
    const g=game(); /* XP 行為: 點作用中按鈕最小化, 點最小化按鈕還原 */
    if(g.isMinimized&&g.isMinimized())g.restoreGame();else if(g.minimizeGame)g.minimizeGame()};
  const showGameCtx=(x,y)=>{
    const g=game(),minimized=!!(g.isMinimized&&g.isMinimized());
    showCtxMenu(x,y,[
      ['還原(R)',()=>g.restoreGame(),!minimized,{bold:minimized}],
      ['移動(M)',null,1],['大小(S)',null,1],
      ['最小化(N)',()=>g.minimizeGame(),minimized],
      ['最大化(X)',null,1],'-', /* 全螢幕程式本即最大化 */
      ['關閉(C)',()=>g.closeGame(),0,{shortcut:'Alt+F4'}]]);
  };
  b.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();showGameCtx(e.clientX,e.clientY)});
  /* Step13: 手機長按工作列按鈕 = 右鍵選單 (iOS Safari 無 contextmenu) */
  let lpTimer=0,lpFired=false;
  b.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;lpFired=false;
    clearTimeout(lpTimer);
    lpTimer=setTimeout(()=>{lpFired=true;showGameCtx(e.clientX,e.clientY)},520);
  });
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>clearTimeout(lpTimer)));
  b.addEventListener('click',e=>{if(lpFired){e.stopImmediatePropagation();e.preventDefault();lpFired=false}},true);
  $x('tasks').appendChild(b);gameTaskBtn=b;syncGameTask();
})();

function showDesktop(){ /* XP 顯示桌面: 全部視窗 + Desktop Games 一併最小化 */
  windows.forEach(w=>{w.el.classList.add('minimized');if(w.taskBtn)w.taskBtn.classList.remove('active')});
  if(game().minimizeGame)game().minimizeGame();
}

/* ---------- 快速啟動 + 系統匣 + 時鐘 ---------- */
(function buildTaskbar(){
  const q=$x('quick');
  const items=[
    ['螢幕破壞 Desktop Games','smash',activateGame],
    ['Internet Explorer','ie',openIE],
    ['我的文件','docs',()=>DESK_ICONS[0].open()],
    ['顯示桌面','desktop',showDesktop]
  ];
  items.forEach(([t,ic,fn])=>{
    const b=document.createElement('button');b.type='button';b.title=t;b.innerHTML=IC[ic];b.onclick=fn;q.appendChild(b);
  });
  const tray=$x('trayIcons');
  [['防毒軟體：防護中','shield',()=>pandaInfected?curePanda(true):showError('info')],['音量','volume',openSoundProps],['區域連線：已連線','trayNet',()=>pandaInfected?openNetwork():showError('network')]].forEach(([t,ic,fn])=>{
    const s=document.createElement('span');s.title=t;s.innerHTML=IC[ic];s.onclick=fn;tray.appendChild(s);
  });
  const tickClock=()=>{const n=new Date();const c=$x('clk');
    const h=n.getHours();c.textContent=(h<12?'上午 ':'下午 ')+((h+11)%12+1)+':'+String(n.getMinutes()).padStart(2,'0');
    c.title=n.toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric',weekday:'long'})};
  tickClock();setInterval(tickClock,10000);
  $x('clk').style.cursor='pointer';$x('clk').addEventListener('click',openCalendarPop);
})();

/* ---------- 開始功能表 ---------- */
let startOpen=false;
function closeStartMenu(){startOpen=false;startMenu.hidden=true;startBtn.classList.remove('open')}
function buildStartMenu(){
  const left=[
    ['Internet Explorer','ie','網際網路瀏覽器',openIE,1],
    ['Outlook Express','mail','電子郵件',()=>showError('network'),1],
    ['Windows Media Player','media','媒體播放程式',()=>showError('dll'),0],
    ['記事本','notepad','',openNotepad,0],
    ['小畫家','paint','',openPaint,0],
    ['螢幕破壞 Desktop Games','smash','九種破壞工具',activateGame,1]
  ];
  const right=[
    ['我的文件','docs',()=>DESK_ICONS[0].open(),1],
    ['我的圖片','pic',()=>folderWin('我的圖片','pic','C:\\Documents and Settings\\user\\My Documents\\My Pictures',[{name:'Bliss.jpg',icon:'pic',err:'info'}]),1],
    ['我的音樂','music',()=>showError('network'),1],
    ['我的電腦','computer',openMyComputer,1],
    ['控制台','control',openControl,0],
    ['說明及支援','help',()=>createWindow({title:'說明及支援中心',icon:'help',kind:'win',width:440,
      body:`<div class="row"><div class="dlgicon">${DLG.info}</div><div><b>操作說明</b><br>· 雙擊桌面「螢幕破壞」圖示啟動遊戲（或開始功能表）<br>· 執行後工作列出現「Desktop Games」按鈕：點一下最小化/還原，右鍵（手機長按）可還原/最小化/關閉<br>· 手機：點圖示啟動，按住拖曳使用工具，右上「工具/最小化/關閉/全螢幕」按鈕操作<br>· 左鍵使用工具破壞桌面，右鍵跳原版選單小視窗<br>· 雙擊桌面圖示開啟視窗，錯誤視窗也可被工具打壞<br>· 錯誤連鎖太多次或 Ctrl+Alt+Del 會藍屏<br>· Esc 回原版選單，再 Esc 回 XP 桌面</div></div>`,
      buttons:[{label:'確定',def:1}]}),0],
    ['搜尋','search',()=>showError('notfound'),0],
    ['執行...','run',openRun,0]
  ];
  startMenu.innerHTML=
    `<div class="sm-head"><span class="avatar">${IC.user}</span><span>${USER_NAME}</span></div>
     <div class="sm-cols">
       <div class="sm-left">${left.map((it,i)=>`<button type="button" class="sm-item${it[4]?' bold':''}" data-l="${i}">${IC[it[1]]}<span>${it[0]}${it[2]?`<small>${it[2]}</small>`:''}</span></button>`).join('')}
         <div class="sm-sep"></div>
         <button type="button" class="sm-item bold" data-all="1"><span style="flex:1;text-align:center">所有程式</span></button>
         <div id="smAll" hidden>
           <button type="button" class="sm-item" data-a="notepad">${IC.notepad}<span>記事本</span></button>
           <button type="button" class="sm-item" data-a="paint">${IC.paint}<span>小畫家</span></button>
           <button type="button" class="sm-item" data-a="cmd">${IC.run}<span>命令提示字元</span></button>
           <button type="button" class="sm-item" data-a="explorer">${IC.computer}<span>Windows 檔案總管</span></button>
           <button type="button" class="sm-item" data-a="taskmgr">${IC.exe}<span>工作管理員</span></button>
           <button type="button" class="sm-item" data-a="regedit">${IC.exe}<span>登錄編輯程式</span></button>
           <button type="button" class="sm-item" data-a="control">${IC.control}<span>控制台</span></button>
           <button type="button" class="sm-item" data-a="err">${IC.exe}<span>系統錯誤產生器</span></button>
           <button type="button" class="sm-item" data-a="bsod">${IC.exe}<span>藍屏模擬器</span></button>
         </div>
       </div>
       <div class="sm-right">${right.map((it,i)=>`${(i===3||i===5)?'<div class="sm-sep"></div>':''}<button type="button" class="sm-item${it[3]?' bold':''}" data-r="${i}">${IC[it[1]]}<span>${it[0]}</span></button>`).join('')}</div>
     </div>
     <div class="sm-foot">
       <button type="button" data-f="logoff">${IC.logoff}<span>登出(<u>L</u>)</span></button>
       <button type="button" data-f="shutdown">${IC.power}<span>關閉電腦(<u>U</u>)</span></button>
     </div>`;
  startMenu.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{closeStartMenu();
    const it=left[+b.dataset.l];
    if(pandaInfected&&!['Internet Explorer','螢幕破壞 Desktop Games'].includes(it[0]))return appFail(it[0]);
    it[3]()});
  startMenu.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{closeStartMenu();
    const it=right[+b.dataset.r];
    if(pandaInfected&&!['我的文件','我的電腦','說明及支援','執行...'].includes(it[0]))return appFail(it[0]);
    it[2]()});
  const all=startMenu.querySelector('[data-all]');
  all.onclick=()=>{const d=startMenu.querySelector('#smAll');d.hidden=!d.hidden};
  startMenu.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{
    closeStartMenu();
    if(b.dataset.a==='cmd')openRun();
    else if(b.dataset.a==='notepad')openNotepad();
    else if(b.dataset.a==='paint')openPaint();
    else if(b.dataset.a==='explorer')openMyComputer();
    else if(b.dataset.a==='taskmgr')openTaskManager();
    else if(b.dataset.a==='regedit')openRegedit();
    else if(b.dataset.a==='control')openControl();
    else if(b.dataset.a==='err')showError(RANDOM_ERRORS[Math.floor(Math.random()*RANDOM_ERRORS.length)]);
    else triggerBSOD('start-menu');
  });
  startMenu.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
    closeStartMenu();
    if(b.dataset.f==='shutdown')openShutdown();
    else showBootMessage('正在登出…','點擊畫面重新登入');
  });
}
buildStartMenu();
startBtn.addEventListener('click',e=>{
  e.stopPropagation();closeToolPop();
  startOpen=!startOpen;startMenu.hidden=!startOpen;startBtn.classList.toggle('open',startOpen);
});
document.addEventListener('pointerdown',e=>{
  if(startOpen&&!startMenu.contains(e.target)&&e.target!==startBtn&&!startBtn.contains(e.target))closeStartMenu();
},true);

/* ---------- 原版選單小視窗（Step 7：取代 Step 6 XP 右鍵小視窗） ----------
   實作在 js/main.js openMenuPop/closeMenuPop（原版 bg05/bg04 深紫底選單圖，
   中央小視窗、桌面可見）。此處僅保留別名供快速啟動/長按/藍屏清理呼叫。 */
function openToolPop(){if(game().openMenuPop)game().openMenuPop()}
function closeToolPop(){if(game().closeMenuPop)game().closeMenuPop()}
window.__xpToolMenu=()=>{closeStartMenu();openToolPop();return true};
/* Step13: 移除觸控長按跳選單 (按住火焰/機關槍靜止時會誤觸);
   手機改用右上觸控工具列「工具」按鈕換工具 (js/main.js buildTouchBar)。 */
/* ---------- XP 右鍵選單（工作列/圖示/標題列；桌面空白右鍵維持原版紫色選單） ---------- */
let ctxEl=null,ctxOpenedAt=0;
function closeCtxMenu(){if(ctxEl){ctxEl.remove();ctxEl=null}}
function showCtxMenu(x,y,items){
  closeCtxMenu();ctxOpenedAt=performance.now();
  ctxEl=document.createElement('div');ctxEl.className='ctxmenu';
  items.forEach(it=>{
    if(it==='-'){const d=document.createElement('div');d.className='ctxsep';ctxEl.appendChild(d);return}
    const b=document.createElement('button');b.type='button';
    const opt=it[3]||{}; /* Step11: XP 選單樣式 {bold:預設項目, shortcut:右側快速鍵, check:勾選} */
    b.innerHTML=`<span class="ctxcheck">${opt.check?'✓':''}</span><span class="ctxlabel${opt.bold?' bold':''}">${esc(it[0])}</span>${opt.shortcut?`<span class="ctxkey">${esc(opt.shortcut)}</span>`:''}`;
    if(it[2]||!it[1])b.disabled=true;
    b.onclick=()=>{closeCtxMenu();if(it[1])it[1]()};
    ctxEl.appendChild(b);
  });
  document.body.appendChild(ctxEl);
  ctxEl.style.left=Math.max(2,Math.min(x,innerWidth-ctxEl.offsetWidth-4))+'px';
  const mh=ctxEl.offsetHeight; /* Step13: 靠近底部時選單向上展開 (工作列右鍵/長按), 不遮住按壓點 */
  ctxEl.style.top=(y+mh>innerHeight-4?Math.max(2,y-mh-2):y)+'px';
}
document.addEventListener('pointerdown',e=>{if(ctxEl&&!ctxEl.contains(e.target)&&performance.now()-ctxOpenedAt>450)closeCtxMenu()},true); /* Step13: 長按放開的相容滑鼠事件不誤關選單 */
let taskbarLocked=true;
$x('tb').addEventListener('contextmenu',e=>{
  if(e.target.closest('#start,#quick,#tray'))return; /* Step13: 交全域路由顯示對應 XP 選單 */
  e.preventDefault();
  showCtxMenu(e.clientX,e.clientY,[
    ['工具列(T)',null,1],'-',
    ['重疊顯示視窗(E)',()=>windows.forEach((w,i)=>{w.el.classList.remove('minimized','maxed');w.el.style.left=(30+i*28)+'px';w.el.style.top=(24+i*24)+'px';focusWin(w)})],
    ['水平並排視窗(H)',()=>windows.forEach((w,i)=>{w.el.classList.remove('minimized','maxed');w.el.style.left='10px';w.el.style.top=(16+i*Math.max(90,Math.floor((deskEl.clientHeight-32)/Math.max(1,windows.length))))+'px'})],
    ['垂直並排視窗(V)',()=>windows.forEach((w,i)=>{w.el.classList.remove('minimized','maxed');w.el.style.left=(10+(i%3)*330)+'px';w.el.style.top=(16+Math.floor(i/3)*250)+'px'})],
    ['顯示桌面(S)',showDesktop],'-',
    ['工作管理員(K)',openTaskManager],
    ['鎖定工作列(L)',()=>{taskbarLocked=!taskbarLocked},0,{check:taskbarLocked}],
    ['內容(R)',()=>showError('info')]]);
});

/* ---------- 藍屏 BSOD + 假重開機 ---------- */
const BSOD_CODES=[
 ['IRQL_NOT_LESS_OR_EQUAL','0x0000000A (0x00000016,0x00000002,0x00000000,0x804E7B8D)'],
 ['PAGE_FAULT_IN_NONPAGED_AREA','0x00000050 (0xF8A2C914,0x00000000,0xBF8F3A21,0x00000000)'],
 ['MEMORY_MANAGEMENT','0x0000001A (0x00041284,0xC0882001,0x00001B8F,0xC0503000)'],
 ['KERNEL_DATA_INPAGE_ERROR','0x0000007A (0xC03E14A8,0xC000000E,0xF84A5384,0x0A3F9860)'],
 ['DRIVER_IRQL_NOT_LESS_OR_EQUAL','0x000000D1 (0x0000000C,0x00000002,0x00000000,0xF86B5A89)']
];
let bsodIdx=0,bsodActive=false,bsodReadyAt=0,bootActive=false;
function triggerBSOD(reason){
  if(bsodActive||bootActive)return;
  bsodActive=true;closeStartMenu();closeToolPop();
  try{game().cancelPress();game().loopStopAll()}catch(e){}
  const [name,code]=BSOD_CODES[bsodIdx++%BSOD_CODES.length];
  const el=$x('bsod');
  el.innerHTML=
`A problem has been detected and Windows has been shut down to prevent damage
to your computer.

${name}

If this is the first time you've seen this Stop error screen,
restart your computer. If this screen appears again, follow
these steps:

Check to make sure any new hardware or software is properly installed.
If this is a new installation, ask your hardware or software manufacturer
for any Windows updates you might need.

If problems continue, disable or remove any newly installed hardware
or software. Disable BIOS memory options such as caching or shadowing.
If you need to use Safe Mode to remove or disable components, restart
your computer, press F8 to select Advanced Startup Options, and then
select Safe Mode.

Technical information:

*** STOP: ${code}

***  desktop_games.sys - Address F86B5A89 base at F86B0000, DateStamp 3d6dd67c

Beginning dump of physical memory
Physical memory dump complete.
<span id="bsodDump">Dumping physical memory to disk: 0</span>`;
  el.hidden=false;
  bsodReadyAt=performance.now()+2600;
  let dump=0;const dumpEl=el.querySelector('#bsodDump');
  const iv=setInterval(()=>{
    if(!bsodActive){clearInterval(iv);return}
    dump=Math.min(100,dump+Math.floor(3+Math.random()*9));
    if(dumpEl)dumpEl.textContent='Dumping physical memory to disk: '+dump;
    if(dump>=100){clearInterval(iv);setTimeout(()=>{if(bsodActive)bootSequence()},900)}
  },160);
}
function clearDesktopWindows(){
  [...windows].forEach(closeWin);closeStartMenu();closeToolPop();
}
/* Step8 重開還原新桌面: 清損傷 canvas/白蟻/火焰/顏料/全部視窗/累計/圖示選取。
   四條重開路徑 (藍屏/重新啟動/關閉/登出) 全匯流 finishBoot, 掛這裡全覆蓋。 */
function resetDesktop(){
  /* Step15: 登錄檔開機啟動項 -> 重開機後病毒仍在, 須防毒清除 */
  [...windows].forEach(closeWin);closeStartMenu();closeToolPop();closeCtxMenu();
  damageScore=0;totalDamage=0;lastErrorAt=0;bsodByDamage=false;window.__xpMoveAt=0;
  document.querySelectorAll('.ic.sel').forEach(e=>e.classList.remove('sel'));
  const all=startMenu.querySelector('#smAll');if(all)all.hidden=true;
  zTop=10;
  if(game().resetDamage)game().resetDamage();
  syncGameTask();
}
/* XP 歡迎使用畫面: 點使用者圖塊登入乾淨桌面 */
function showWelcome(){
  const el=$x('boot');bootActive=true;
  el.className='welcome';el.dataset.welcome='1';delete el.dataset.msg;
  el.innerHTML=`<div class="wel-top"></div>
    <div class="wel-mid"><div class="wel-left"><div class="wel-logo">${IC.flag}<span>Microsoft<sup>®</sup> Windows<sup>XP</sup></span></div>
    <div class="wel-title">歡迎使用</div></div>
    <div class="wel-right"><button type="button" class="wel-user"><span class="avatar">${IC.user}</span><span>${USER_NAME}</span></button>
    <div class="wel-hint">按一下您的使用者名稱開始</div></div></div>
    <div class="wel-bot"><span>登入後桌面將還原為全新狀態</span></div>`;
  el.hidden=false;
  const enter=()=>{delete el.dataset.welcome;el.className='';finishBoot()};
  el.querySelector('.wel-user').onclick=enter;
  el._enterWelcome=enter;
}
function finishBoot(){
  bootActive=false;bsodActive=false;
  const el=$x('boot');el.hidden=true;el.className='';delete el.dataset.welcome;$x('bsod').hidden=true;
  resetDesktop(); /* Step8: 重開還原一個新的桌面 (取代 Step6 損傷保留) */
  game().setState('desktop'); /* Step9: 重開後回乾淨 XP 桌面, 點圖示重新啟動遊戲 */
  if(pandaInfected)setTimeout(()=>{pandaTargets().filter(el=>!el.textContent.includes('熊貓燒香')).forEach(swapToPanda);
    createWindow({title:'熊貓燒香',icon:'panda',dialog:true,width:380,
      body:`<div class="row"><div class="dlgicon">${IC.panda}</div><div>重開機後「熊貓燒香」仍隨開機自動啟動（登錄檔 Run 啟動項：spoclsv.exe）。<br><br>請使用防毒軟體清除。</div></div>`,
      buttons:[{label:'清除病毒',def:1,action:c=>{c();curePanda(true)}},{label:'稍後再說'}]})},600);
}
function bootSequence(){
  bsodActive=false;$x('bsod').hidden=true;
  bootActive=true;closeStartMenu();closeToolPop();
  try{game().cancelPress();game().loopStopAll()}catch(e){}
  resetDesktop(); /* 開機期間先清實體, 防火焰/顏料落地污染新桌面 */
  const el=$x('boot');el.className='';delete el.dataset.msg;delete el.dataset.welcome;
  el.innerHTML='';
  el.hidden=false;
  setTimeout(()=>{
    if(!bootActive)return;
    el.innerHTML=`<div class="bootlogo">${IC.flag}<div class="bt">Microsoft<sup>®</sup> Windows<sup>XP</sup></div></div>
      <div class="bootbar"><i></i></div>
      <div class="bootfoot"><span>Copyright © Microsoft Corporation</span><span>Microsoft</span></div>`;
  },750);
  setTimeout(()=>{if(bootActive)showWelcome()},750+2300);
}
function showBootMessage(msg,hint){
  bootActive=true;bsodActive=false;$x('bsod').hidden=true;
  closeStartMenu();closeToolPop();
  try{game().cancelPress();game().loopStopAll()}catch(e){}
  const el=$x('boot');el.className='bluescreen';
  el.innerHTML=`<div class="offmsg">${IC.flag}<div>${esc(msg)}</div><small>${esc(hint)}</small></div>`;
  el.hidden=false;
  el.dataset.msg='1';
}
/* 藍屏/開機期間攔截輸入；任意鍵/點擊（延遲後）→ 假重開機 */
document.addEventListener('pointerdown',e=>{
  if(bsodActive){e.stopPropagation();e.preventDefault();
    if(performance.now()>=bsodReadyAt)bootSequence();return}
  if(bootActive){e.stopPropagation();e.preventDefault();
    const el=$x('boot');
    if(el.dataset.welcome){if(el._enterWelcome)el._enterWelcome()}
    else if(el.dataset.msg){delete el.dataset.msg;bootSequence()}
    return}
},true);
document.addEventListener('keydown',e=>{
  if(bsodActive){e.stopPropagation();e.preventDefault();
    if(performance.now()>=bsodReadyAt)bootSequence();return}
  if(bootActive){e.stopPropagation();e.preventDefault();
    const el=$x('boot');
    if(el.dataset.welcome){if(el._enterWelcome)el._enterWelcome()}
    else if(el.dataset.msg){delete el.dataset.msg;bootSequence()}
    return}
  if(e.ctrlKey&&e.altKey&&(e.key==='Delete'||e.key==='Del')){e.preventDefault();e.stopPropagation();triggerBSOD('ctrl-alt-del');return}
  if(e.key==='Escape'&&startOpen){e.stopPropagation();e.preventDefault();closeStartMenu();return}
},true);
deskEl.addEventListener('contextmenu',e=>{
  /* Step9: 未啟動遊戲時桌面空白右鍵 = XP 桌面右鍵選單; 遊戲中右鍵由 main.js 跳原版選單小視窗
     Step13: 圖示/視窗不攔截, 交各自處理或全域路由; 其餘一律封鎖原生選單 */
  if(e.target.closest('.ic')||e.target.closest('.xpwin'))return;
  e.preventDefault();
  if(game().getState()!=='desktop'){closeCtxMenu();return}
  showCtxMenu(e.clientX,e.clientY,[
    ['螢幕破壞 Desktop Games',()=>{if(game().launchGame)game().launchGame()}],
    ...(pandaInfected?[['使用防毒軟體清除病毒',()=>curePanda(true)],'-']:[]),'-',
    ['排列圖示(I)',null,1],
    ['重新整理(E)',()=>{document.querySelectorAll('.ic.sel').forEach(o=>o.classList.remove('sel'))}],'-',
    ['貼上(P)',null,1],['貼上捷徑(S)',null,1],'-',
    ['新增(W)',()=>{const box=document.getElementById('icons');const d=document.createElement('div');
      d.className='ic';d.innerHTML=IC.folder+'<span>新增資料夾</span>';box.appendChild(d)}],'-',
    ['內容(R)',openDisplayProps]]);
});

/* ---------- 工具破壞視窗 + 損傷累積觸發錯誤 ---------- */
const TOOL_DMG=[3,1.2,1,1.4,.6,1.6,1.2,0,0]; /* 錘/鋸/槍/火/顏料/相位/印章；白蟻/沖洗不打壞視窗 */
let lastMoveHitAt=0;
window.__xpToolHit=(x,y,tool,kind)=>{
  if(bsodActive||bootActive||game().getState()!=='play')return;
  const now=performance.now();
  /* Step10: move 命中節流 50ms（視窗受擊本有 130ms 冷卻、損傷累積 150ms 節流），
     高回報率滑鼠移動時不再每事件排序視窗＋讀 offset 觸發 layout。start/shot 不節流。 */
  if(kind==='move'){if(now-lastMoveHitAt<50)return;lastMoveHitAt=now}
  /* 視窗破壞：命中最上層視窗 */
  const dmg=TOOL_DMG[tool]||0;
  if(dmg>0){
    const sorted=windows.length>1?[...windows].sort((a,b)=>(+b.el.style.zIndex||0)-(+a.el.style.zIndex||0)):windows;
    for(const w of sorted){
      if(w.el.classList.contains('minimized'))continue;
      const l=w.el.offsetLeft,t=w.el.offsetTop,r=l+w.el.offsetWidth,b=t+w.el.offsetHeight;
      if(x>=l&&x<=r&&y>=t&&y<=b){
        if(kind!=='start'&&now-w.lastHit<130)break;
        w.lastHit=now;w.hp-=dmg*(kind==='move'?.55:1);
        w.el.classList.remove('winshake');void w.el.offsetWidth;w.el.classList.add('winshake');
        if(w.crack)w.crack.style.opacity=Math.min(.95,Math.max(0,1-w.hp/w.hpMax)).toFixed(2);
        if(w.hp<=0){closeWin(w);ding('error')}
        break;
      }
    }
  }
  /* 損傷累積：達門檻隨機跳錯誤（冷卻 18 秒、不煩人） */
  let inc=0;
  if(kind==='start')inc=2;
  else if(kind==='shot')inc=.7;
  else if(kind==='move'&&now-(window.__xpMoveAt||0)>150){window.__xpMoveAt=now;inc=.8}
  damageScore+=inc;totalDamage+=inc;
  if(damageScore>=46&&now-lastErrorAt>18000&&openCount('error')<3){
    damageScore=0;lastErrorAt=now;
    if(Math.random()<.85)showError(RANDOM_ERRORS[Math.floor(Math.random()*RANDOM_ERRORS.length)]);
  }
  if(!bsodByDamage&&totalDamage>=420){bsodByDamage=true;triggerBSOD('damage')}
};
window.__xp={showError,triggerBSOD,bootSequence,openToolPop,closeToolPop,windows,resetDesktop,showWelcome,syncGameTask,activateGame,showDesktop,userName:USER_NAME,isInfected:()=>pandaInfected,infectPanda,curePanda,openTaskManager,openRegedit,openNetwork,pandaState:()=>({...pandaEvents,infected:pandaInfected}),forcePandaEvents,getDamage:()=>({damageScore,totalDamage,bsodByDamage})};

/* ---------- Step13: 全面鎖定瀏覽器原生右鍵, 只顯示模擬 XP 選單 ----------
   各元素既有 contextmenu 處理 (桌面/圖示/工作列按鈕/標題列) 先行;
   未被處理的右鍵在此依目標路由到對應 XP 選單, 其餘直接封鎖。 */
document.addEventListener('contextmenu',e=>{
  if(e.defaultPrevented)return; /* 已顯示 XP 選單 */
  e.preventDefault(); /* 全面封鎖原生選單 */
  const t=e.target,x=e.clientX,y=e.clientY;
  if(!t.closest('.ctxmenu'))closeCtxMenu(); /* 右鍵他處先關舊選單 */
  if(bsodActive||bootActive)return;
  if(t.closest('#touchBar,.ctxmenu,#shutdownOv,#screenFlash'))return;
  const input=t.closest('input,textarea');
  if(input){ /* XP 編輯選單 */
    const hasSel=input.selectionStart!==input.selectionEnd;
    showCtxMenu(x,y,[
      ['復原(U)',()=>{input.focus();document.execCommand('undo')},0,{shortcut:'Ctrl+Z'}],'-',
      ['剪下(T)',()=>{input.focus();document.execCommand('cut')},!hasSel,{shortcut:'Ctrl+X'}],
      ['複製(C)',()=>{input.focus();document.execCommand('copy')},!hasSel,{shortcut:'Ctrl+C'}],
      ['貼上(P)',async()=>{input.focus();
        try{const txt=await navigator.clipboard.readText();
          document.execCommand('insertText',false,txt)}catch(err){document.execCommand('paste')}},0,{shortcut:'Ctrl+V'}],'-',
      ['全選(A)',()=>{input.focus();input.select()},0,{shortcut:'Ctrl+A'}]]);
    return;
  }
  const smItem=t.closest('#startMenu .sm-item, #startMenu .sm-foot button');
  if(smItem){showCtxMenu(x,y,[
    ['開啟(O)',()=>smItem.click(),0,{bold:true}],'-',
    ['內容(R)',()=>showError('info')]]);return}
  if(t.closest('#startMenu'))return;
  if(t.closest('#start')){showCtxMenu(x,y,[
    ['開啟(O)',()=>{if(!startOpen)startBtn.click()},0,{bold:true}],
    ['瀏覽(X)',()=>showError('info')],
    ['搜尋(E)...',()=>showError('notfound')],'-',
    ['內容(R)',()=>showError('info')]]);return}
  const qBtn=t.closest('#quick button');
  if(qBtn){showCtxMenu(x,y,[
    ['開啟(O)',()=>qBtn.click(),0,{bold:true}],'-',
    ['刪除(D)',null,1],
    ['內容(R)',()=>showError('info')]]);return}
  if(t.closest('#quick'))return;
  if(t.closest('#tray')){showCtxMenu(x,y,[
    ['調整日期/時間(A)',()=>showError('info')],
    ['自訂通知(N)...',()=>showError('info')],'-',
    ['內容(R)',()=>showError('info')]]);return}
  const fileItem=t.closest('.fileitem');
  if(fileItem){showCtxMenu(x,y,[
    ['開啟(O)',()=>fileItem.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})),0,{bold:true}],'-',
    ['傳送到(N)',null,1],
    ['內容(R)',()=>showError('info')]]);return}
  const winEl=t.closest('.xpwin');
  if(winEl){ /* 視窗本體右鍵 = 系統選單 */
    const w=windows.find(o=>o.el===winEl);if(!w)return;
    const min=winEl.classList.contains('minimized'),max=winEl.classList.contains('maxed');
    showCtxMenu(x,y,[
      ['還原(R)',()=>{winEl.classList.remove('minimized','maxed');focusWin(w)},!min&&!max],
      ['移動(M)',null,1],['大小(S)',null,1],
      ['最小化(N)',()=>{winEl.classList.add('minimized');if(w.taskBtn)w.taskBtn.classList.remove('active')},min],
      ['最大化(X)',()=>{winEl.classList.remove('minimized');winEl.classList.add('maxed');focusWin(w)},max],'-',
      ['關閉(C)',()=>closeWin(w),0,{shortcut:'Alt+F4'}]]);
    return;
  }
  /* 其餘區域 (遊戲畫面/標題/選單/提示等): 只封鎖, 不顯示選單
     (遊戲中右鍵已由 main.js 跳原版選單小視窗) */
});
