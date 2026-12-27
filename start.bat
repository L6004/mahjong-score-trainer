@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ====================================================
echo   立直麻将点数计算训练工具 - 正在启动...
echo   浏览器将自动打开 http://127.0.0.1:5173/
echo   关闭本窗口即可停止服务
echo ====================================================
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:5173/"
call npm.cmd run dev
pause
