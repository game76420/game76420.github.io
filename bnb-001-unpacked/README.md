# BnB_001 解包包

`BnB_001_unpacked.zip` 因 GitHub 網頁上傳單檔上限，切成 3 份：

- `BnB_001_unpacked.zip.part00`
- `BnB_001_unpacked.zip.part01`
- `BnB_001_unpacked.zip.part02`

合併（Windows PowerShell）：

```powershell
cmd /c copy /b BnB_001_unpacked.zip.part00+BnB_001_unpacked.zip.part01+BnB_001_unpacked.zip.part02 BnB_001_unpacked.zip
```

合併（macOS / Linux）：

```bash
cat BnB_001_unpacked.zip.part00 BnB_001_unpacked.zip.part01 BnB_001_unpacked.zip.part02 > BnB_001_unpacked.zip
```

完整檔案 SHA-256：`6e0f77cf56c540c457c2b294b0c4ae2ad7cdb7624d5848125ea9fc4802eada4b`
