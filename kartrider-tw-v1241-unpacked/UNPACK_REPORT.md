# 《跑跑卡丁車》台版 v1241 安裝檔靜態解包報告

日期：2026-12-25

## 來源與下載驗證

- 來源：Internet Archive 項目 `kartrider_1241_tw`（KartRider v1241 TW setup）
  - https://archive.org/details/kartrider_1241_tw
- 安裝檔：`PopKart_Setup_P554.exe`
- 下載網址：https://archive.org/download/kartrider_1241_tw/PopKart_Setup_P554.exe
- 檔案大小：500,064,519 bytes（約 476.9 MiB），與 Archive metadata 標示相符
- SHA-256：`5a4cb1c8572473f36b3232e955009133898aab363d097f1d4cc5ba8127ec6174`
- MD5：`d46cf9255660ee0a748c054c09aa8a55`（與 Archive metadata 標示的 MD5 相符，確認下載完整無損）

## 安裝檔類型與解包方式

- 類型：PE32 GUI 執行檔，Nullsoft Installer（NSIS-2）自解壓安裝包，LZMA 固實壓縮
- 解包方式：以 7-Zip 23.01 靜態解包（`7z x`），**未執行任何 exe/dll，未使用 Wine 跑安裝程式**
- 解包結果：Everything is Ok，完整解出

## 解包盤點

- 檔案總數：452 個
- 解包後總大小：586,946,074 bytes（約 559.8 MiB）
- 頂層結構：
  - `Data/`：421 個檔案，573,249,577 bytes（遊戲資源，幾乎全為 `.rho` 資源包）
  - 根目錄：27 個檔案，13,515,202 bytes（主程式、DLL、防護元件等）
  - `$PLUGINSDIR/`：4 個檔案，181,295 bytes（NSIS 安裝程式外掛，非遊戲本體）
- 副檔名統計（前幾名）：
  - `.rho`：420 個，573,235,968 bytes
  - `.exe`：5 個，6,143,082 bytes
  - `.dll`：7 個，5,130,240 bytes
  - `.dl0`：8 個，889,264 bytes（GameGuard/HackShield 防護元件，副檔名改名）
  - `.ex0`：2 個，834,240 bytes（Patcher.ex0、HSUpdate.ex0）
  - 其餘：`.bmp` 3 個、`.des` 1 個、`.jp0` 1 個、`.pk` 1 個（Data/aaa.pk）、`.ini` 2 個、`.pin` 1 個、`.en0` 1 個

## 關鍵檔案

| 檔案 | 大小 (bytes) | 說明 |
|---|---:|---|
| KartRider.exe | 4,185,440 | 遊戲主程式，PE32，檔案日期 2010-12-14 |
| KartRider.pin | 572 | 連線設定（加密/混淆格式），檔案日期 2010-12-22 |
| KartRiderTW.ini | 367 | 台版設定（非明文），檔案日期 2006-12-07 |
| Patcher.ex0 | 675,840 | 更新程式（副檔名改名） |
| KartRecovery.exe | 352,256 | 修復工具 |
| NMService.exe | 1,466,368 | Nexon Messenger 相關服務 |
| Uninstall.exe | 57,098 | NSIS 產生的反安裝程式 |
| Data/stuff.rho | 77,567,232 | 最大資源包 |
| Data/kart.rho | 36,967,936 | 車輛資源 |
| Data/dialog.rho | 22,965,504 | 對話/介面文字資源 |
| Data/item.rho | 14,565,632 | 道具資源 |
| Data/stage_scene.rho | 14,259,712 | 場景資源 |
| Data/stage_common.rho | 11,860,480 | 共用場景資源 |
| Data/zeta_tw_scenario.rho | 10,736,640 | 台版劇情/任務資源 |
| Data/track_common.rho | 8,033,280 | 賽道共用資源 |

`Data/` 內 `.rho` 資源包依前綴分類：track 169 個、sound 63 個、stage 58 個、pet 48 個、character 35 個、theme 17 個、zeta 15 個、gui 8 個，另有 stuff/kart/item/dialog/effect/etc/myRoom 等單一資源包。

## 版本資訊（靜態讀取）

- KartRider.exe PE 版本資源：
  - CompanyName：Nexon Corporation
  - FileDescription：CrazyRacing KartRider Client
  - FileVersion：1, 1242, 0, 0
  - ProductName：KartRider Client
- 注意：主程式 FileVersion 為 **1242**，與 Archive 項目名稱的 v1241 差一號；安裝檔名為 `PopKart_Setup_P554.exe`（P554 為遊戲橘子安裝檔編號）。檔案日期集中在 2010-12-14～2010-12-22，與 v1241 約 2010-12-24 的年代判斷相符。

## 備註

- 本次僅做下載與靜態解包，未執行任何原版 exe/dll。
- 台版伺服器已於 2023-01-31 結束營運，此客戶端無法登入官方伺服器，僅供保存與靜態研究。
