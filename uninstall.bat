@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ======================================================
echo   AGY Gemini-tan HUD 一键安全卸载程序 (Antigravity App 2.0)
echo ======================================================
echo.
echo 正在安全移除主窗口 HUD 补丁与插件外置资产（不影响其他标准 app.asar 修改）...
node setup.cjs --uninstall --kill --relaunch
if errorlevel 1 (
  echo.
  echo [!] 卸载遇到问题，请关闭 Antigravity 后重试。
  pause
  exit /b 1
)
echo.
echo [√] 已卸载并恢复 Antigravity！
timeout /t 3 >nul
