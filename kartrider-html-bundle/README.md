雙擊 index.html 即可玩（解壓完整包或輕量版後）

# 整合包分卷說明

完整包 `kartrider_html_bundle`（檢視器＋單檔遊戲＋完整資源，含 raw/ 原始鏡像）壓成 zip 後切成 40MiB 分卷（比照先前 GitHub API 單檔限制；卷數多但每卷好傳、壞一卷只需重傳一卷）。輕量版不需分卷，直接解壓。

## 檔案清單

- 完整包未壓縮：66,417 檔，2,390,671,533 bytes（2.23 GiB）
- `kartrider_html_bundle.zip`（合併後）：1,285,634,400 bytes（1.20 GiB）
- `kartrider_html_bundle.zip` SHA-256：`34553efb3e25905e19ea51e478b78e8ba42760a6e0b207ba95f81fcf19ba3869`
- 分卷：31 卷（下表）
- `kartrider_html_lite.zip`（輕量版：單檔遊戲 index.html＋README＋檢視器 zip）：3,377,437 bytes（3.22 MiB），SHA-256：`5321566af4ce28a5668051b8f8227fe3b1d9a07374fbc336094436215c537a88`

| 分卷 | 大小 (bytes) | 大小 | SHA-256 |
|---|---:|---|---|
| kartrider_html_bundle.zip.001 | 41,943,040 | 40.00 MiB | `80fa48e102f5da1e415a9184465948caf1a83b8d4f7c85149f46319738dcdb11` |
| kartrider_html_bundle.zip.002 | 41,943,040 | 40.00 MiB | `c882c406224b7613751bad4a4de36ad1759eb804f1fd669cca608c8d1d17802f` |
| kartrider_html_bundle.zip.003 | 41,943,040 | 40.00 MiB | `0f2d5648fcd5f9e6d77cefd3bc215a092e0aade8a2745a6f75e36ae1384c5fae` |
| kartrider_html_bundle.zip.004 | 41,943,040 | 40.00 MiB | `f39301d218857d1cbe7c1769f806365f4a1691e8a98f7a5d99462a1336a66ade` |
| kartrider_html_bundle.zip.005 | 41,943,040 | 40.00 MiB | `f9b7a8a694861b2fdc8233c14010907c4b91c5364ffbbf07e774550cea7f3629` |
| kartrider_html_bundle.zip.006 | 41,943,040 | 40.00 MiB | `5ae9c55ba2dd07039ce73659cddb8f5fee47ac4624f8a43521ab3a8613025f81` |
| kartrider_html_bundle.zip.007 | 41,943,040 | 40.00 MiB | `254375393583d7499e63eafa62af9a31c478a090af91139d78efcf971383c002` |
| kartrider_html_bundle.zip.008 | 41,943,040 | 40.00 MiB | `3a6cbbb72f44f5220891cf5a55225e86e5c55af4d0a494940a115d8b03af0595` |
| kartrider_html_bundle.zip.009 | 41,943,040 | 40.00 MiB | `33159446a751c3b76f145095f9210fb791e9f4a6e8c2448dbda167a3a90bde77` |
| kartrider_html_bundle.zip.010 | 41,943,040 | 40.00 MiB | `6a374fa96aeeb875d68ff23af4e88a1209d1f0425e8971d2564253fd8e256d47` |
| kartrider_html_bundle.zip.011 | 41,943,040 | 40.00 MiB | `a68c39417c68e96cadb94fada30b0709f7e4c00ef44e817ac77693a26782dbd4` |
| kartrider_html_bundle.zip.012 | 41,943,040 | 40.00 MiB | `5eecdbcb9fa5f9928e206e8f6c817020bce012da69e30d2e518795170aa4fcfb` |
| kartrider_html_bundle.zip.013 | 41,943,040 | 40.00 MiB | `e23117718e784007580de375beca8f2cdfea80348586f3e758f1083c1328136b` |
| kartrider_html_bundle.zip.014 | 41,943,040 | 40.00 MiB | `37bff4fbeaee9faa681cb6452fb74192ca4ed2aaff299ecd24f3c6eb25a996c9` |
| kartrider_html_bundle.zip.015 | 41,943,040 | 40.00 MiB | `5e168e15e0d90edd65df576eb42d9c197745860f20b196d4813285018ab5c960` |
| kartrider_html_bundle.zip.016 | 41,943,040 | 40.00 MiB | `ebc9fa765627008ca894f249cb55c86e25fa29eb0e030bb868baa621eb042fc0` |
| kartrider_html_bundle.zip.017 | 41,943,040 | 40.00 MiB | `7a7be4945587e45442730c5236bb61a5ab54633a6d24533e970361dcf135df6c` |
| kartrider_html_bundle.zip.018 | 41,943,040 | 40.00 MiB | `8d95f6388f4cd71200fb76a51d6a342febc5ddfb03b108ac7ccbcb5512481b83` |
| kartrider_html_bundle.zip.019 | 41,943,040 | 40.00 MiB | `e81ea35474587b27e80350fc1c1c39a3f20027534e9d2001839ec7c908c38188` |
| kartrider_html_bundle.zip.020 | 41,943,040 | 40.00 MiB | `a88b22050d246eed6f3d3de21868d650aef9824d918ed227a6c69b082a3e1a80` |
| kartrider_html_bundle.zip.021 | 41,943,040 | 40.00 MiB | `a2d0eb57a0fdb320a3d5889f4af2c859823020ec859a1722cdab98e48beb0be4` |
| kartrider_html_bundle.zip.022 | 41,943,040 | 40.00 MiB | `d090516fb7950a901aaa5dea04f93dc5ae3a4583e3f38c30f09061ec648e74cc` |
| kartrider_html_bundle.zip.023 | 41,943,040 | 40.00 MiB | `61208fec831543efd5f230a718bab1caafb47e1cf89d37a6f30dd527334d0130` |
| kartrider_html_bundle.zip.024 | 41,943,040 | 40.00 MiB | `696d3091059df4e7aa73115b6caabe8c744b626f470bacd09be075ec8fac99f0` |
| kartrider_html_bundle.zip.025 | 41,943,040 | 40.00 MiB | `b7b669b0edef01fe6bf7b0663af9a616c8c2fee0d1c1a186e1111e6ceba355b2` |
| kartrider_html_bundle.zip.026 | 41,943,040 | 40.00 MiB | `93e0b20cf49ab155870d808e70da0df4bad05548b01e8b061f2c6cf62aa32756` |
| kartrider_html_bundle.zip.027 | 41,943,040 | 40.00 MiB | `2793951f42dc20b4b20353a4452cbe3d644bedc79916c9439dac5f5c0d30f088` |
| kartrider_html_bundle.zip.028 | 41,943,040 | 40.00 MiB | `dbe77892b32682495ae58d15a978954d7505b3955fe1e1f0fca60292c6f2b180` |
| kartrider_html_bundle.zip.029 | 41,943,040 | 40.00 MiB | `4424551651bb841f45a226dd505d690fb7bbf07f23799421215a9c46a309be99` |
| kartrider_html_bundle.zip.030 | 41,943,040 | 40.00 MiB | `341e3f4b45bd0d03b4a243d878b7a894b289a3ab069c01f4a2a76325358742ca` |
| kartrider_html_bundle.zip.031 | 27,343,200 | 26.08 MiB | `bd8184063324cd0c6acaf8904a1a4a8f5eea863321e4f12f7218d32ad21a63e9` |

## 合併＋解壓（Windows）

把全部 `.001`~`.031` 分卷放在同一資料夾，開命令提示字元（cmd）執行：

```bat
copy /b kartrider_html_bundle.zip.001+kartrider_html_bundle.zip.002+kartrider_html_bundle.zip.003+kartrider_html_bundle.zip.004+kartrider_html_bundle.zip.005+kartrider_html_bundle.zip.006+kartrider_html_bundle.zip.007+kartrider_html_bundle.zip.008+kartrider_html_bundle.zip.009+kartrider_html_bundle.zip.010+kartrider_html_bundle.zip.011+kartrider_html_bundle.zip.012+kartrider_html_bundle.zip.013+kartrider_html_bundle.zip.014+kartrider_html_bundle.zip.015+kartrider_html_bundle.zip.016+kartrider_html_bundle.zip.017+kartrider_html_bundle.zip.018+kartrider_html_bundle.zip.019+kartrider_html_bundle.zip.020+kartrider_html_bundle.zip.021+kartrider_html_bundle.zip.022+kartrider_html_bundle.zip.023+kartrider_html_bundle.zip.024+kartrider_html_bundle.zip.025+kartrider_html_bundle.zip.026+kartrider_html_bundle.zip.027+kartrider_html_bundle.zip.028+kartrider_html_bundle.zip.029+kartrider_html_bundle.zip.030+kartrider_html_bundle.zip.031 kartrider_html_bundle.zip
certutil -hashfile kartrider_html_bundle.zip SHA256
```

雜湊應等於上方 `kartrider_html_bundle.zip` SHA-256。之後用檔案總管右鍵「解壓縮全部」或 7-Zip 解壓，進 `kartrider_html_bundle` 資料夾，雙擊 `index.html` 即可玩。

## 合併＋解壓（Linux / macOS）

```bash
cat kartrider_html_bundle.zip.* > kartrider_html_bundle.zip
sha256sum -c SHA256SUMS   # 驗分卷與輕量版
sha256sum kartrider_html_bundle.zip        # 應等於上方合併後 SHA-256
unzip kartrider_html_bundle.zip
```

之後進 `kartrider_html_bundle/`，雙擊 `index.html` 即可玩（不需 http server）。

## 輕量版

`kartrider_html_lite.zip` 直接解壓，雙擊 `index.html` 即可玩；不含完整資源，檢視器在 zip 內的 `tools/kartrider_resource_viewer.zip`。

未解/近似揭露與結構說明見完整包內 `README.md` 與 `REPORT.md`。
