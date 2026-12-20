@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ======================================================
echo   AGY Gemini-tan HUD 一键安装 / 更新程序 (Antigravity App 2.0)
echo ======================================================
echo.
echo 正在同步 Gemini-tan 立绘与台词资产，并安装主窗口 HUD 补丁...
echo (增量写入标准 app.asar，保留其他标准插件修改，并安全重启 Antigravity App 2.0)
echo.
node setup.cjs --kill --relaunch
if errorlevel 1 (
  echo.
  echo [!] 安装未完成，请根据上方报错排查（需 Node.js 18+、标准 app.asar 目录结构及写入权限）。
  pause
  exit /b 1
)
echo.
echo [√] 安装完成！Antigravity 已重新启动，AGY Gemini-tan HUD 已激活。
timeout /t 3 >nul
