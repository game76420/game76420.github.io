@echo off
g++ -O2 -std=c++17 -municode -mwindows -static -o 點陣圖轉向量圖.exe src\engine.cpp src\image_io.cpp src\main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid
