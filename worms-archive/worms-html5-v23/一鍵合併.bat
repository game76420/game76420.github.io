@echo off
chcp 65001 >nul
rem 百戰天蟲 HTML5 一鍵合併：雙擊自動提取原版資源並複製進遊戲資料夾
rem 原版 worms 資料夾請放在本資料夾同層（worms\），或把資料夾拖到本 bat 上
cd /d %~dp0
where python >nul 2>nul
if %errorlevel%==0 (
  python "一鍵合併.py" "%~1"
) else (
  py "一鍵合併.py" "%~1"
)
echo.
pause
