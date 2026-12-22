@echo off
chcp 65001 >nul
cd /d %~dp0
python worms_extractor.py
if errorlevel 1 (
  echo.
  echo 啟動失敗：請確認已安裝 Python 3.8 以上，且 python 在 PATH 中。
  pause
)
