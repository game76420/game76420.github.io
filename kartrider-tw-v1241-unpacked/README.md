# 《跑跑卡丁車》台版 v1241 解包檔

本資料夾為《跑跑卡丁車》台灣版 v1241 客戶端安裝檔的靜態解包結果，供保存與研究。

## 來源

- Internet Archive 項目：`kartrider_1241_tw`（KartRider v1241 TW setup）
  - https://archive.org/details/kartrider_1241_tw
- 安裝檔：`PopKart_Setup_P554.exe`（500,064,519 bytes，約 476.9 MiB）
- 版本年代：v1241，約 2010-12-24（主程式 KartRider.exe 的 FileVersion 為 1, 1242, 0, 0，檔案日期 2010-12-14）
- 安裝檔 SHA-256：`5a4cb1c8572473f36b3232e955009133898aab363d097f1d4cc5ba8127ec6174`
- 安裝檔 MD5：`d46cf9255660ee0a748c054c09aa8a55`（與 Internet Archive metadata 相符）

## 解包方式

安裝檔為 NSIS（Nullsoft Installer）自解壓格式，以 7-Zip 靜態解包，**未執行任何 exe/dll**。解包盤點詳見同資料夾的 `UNPACK_REPORT.md`。

- 解包後檔案數：452 個
- 解包後總大小：586,946,074 bytes（約 559.8 MiB）
- 主要內容：`Data/` 下 420 個 `.rho` 資源包、根目錄主程式 `KartRider.exe` 等

## 分卷說明與合併方式

因 GitHub 單檔與 API 上傳上限，解包結果壓成的 zip 切成 13 個分卷（每份不超過 40MiB）：

- `kartrider_tw_v1241_unpacked.zip.part00`～`part11`：各 41,943,040 bytes
- `kartrider_tw_v1241_unpacked.zip.part12`：39,551,152 bytes

合併後 zip：`kartrider_tw_v1241_unpacked.zip`，542,867,632 bytes
合併後 zip SHA-256：`d9487fcfd5a586967131586cee2d63e711b893ec374f31119ecbb744f4dea4b0`

### Windows 合併

```bat
copy /b kartrider_tw_v1241_unpacked.zip.part00+kartrider_tw_v1241_unpacked.zip.part01+kartrider_tw_v1241_unpacked.zip.part02+kartrider_tw_v1241_unpacked.zip.part03+kartrider_tw_v1241_unpacked.zip.part04+kartrider_tw_v1241_unpacked.zip.part05+kartrider_tw_v1241_unpacked.zip.part06+kartrider_tw_v1241_unpacked.zip.part07+kartrider_tw_v1241_unpacked.zip.part08+kartrider_tw_v1241_unpacked.zip.part09+kartrider_tw_v1241_unpacked.zip.part10+kartrider_tw_v1241_unpacked.zip.part11+kartrider_tw_v1241_unpacked.zip.part12 kartrider_tw_v1241_unpacked.zip
```

### Linux / macOS 合併

```sh
cat kartrider_tw_v1241_unpacked.zip.part00 kartrider_tw_v1241_unpacked.zip.part01 kartrider_tw_v1241_unpacked.zip.part02 kartrider_tw_v1241_unpacked.zip.part03 kartrider_tw_v1241_unpacked.zip.part04 kartrider_tw_v1241_unpacked.zip.part05 kartrider_tw_v1241_unpacked.zip.part06 kartrider_tw_v1241_unpacked.zip.part07 kartrider_tw_v1241_unpacked.zip.part08 kartrider_tw_v1241_unpacked.zip.part09 kartrider_tw_v1241_unpacked.zip.part10 kartrider_tw_v1241_unpacked.zip.part11 kartrider_tw_v1241_unpacked.zip.part12 > kartrider_tw_v1241_unpacked.zip
# 或
cat kartrider_tw_v1241_unpacked.zip.part* > kartrider_tw_v1241_unpacked.zip
```

合併後解壓縮 zip，得到 `unpacked/` 資料夾即為完整解包結果。

## 備註

台版伺服器已於 2023-01-31 結束營運，此客戶端無法登入官方伺服器，僅供保存與靜態研究。版權屬 Nexon Corporation / 遊戲橘子所有。
