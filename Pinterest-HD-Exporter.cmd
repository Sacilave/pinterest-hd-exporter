@echo off
setlocal EnableExtensions
cd /d "%~dp0"

rem Portable GitHub Release: bundled Node + dependencies + hermetic Chromium.
if exist "%~dp0runtime\node.exe" (
  if exist "%~dp0node_modules\playwright-core\.local-browsers" set "PLAYWRIGHT_BROWSERS_PATH=0"
  "%~dp0runtime\node.exe" "%~dp0src\cli.mjs" %*
  goto :finish
)

rem Source checkout: one-click bootstrap when system Node.js is available.
where node >nul 2>nul || (
  echo [ERROR] Node.js 22+ was not found.
  echo [错误] 未检测到 Node.js 22+。
  echo Download a portable package from GitHub Releases, or install Node.js 22+ first.
  echo 请优先下载 GitHub Releases 便携包，或先安装 Node.js 22+。
  set "EXITCODE=1"
  goto :finish
)
where npm >nul 2>nul || (
  echo [ERROR] npm was not found. / 未检测到 npm。
  set "EXITCODE=1"
  goto :finish
)

if not exist "%~dp0data" mkdir "%~dp0data" >nul 2>nul
set "SETUP_MARKER=%~dp0data\.source-setup-v1.0.0"
if not exist "%SETUP_MARKER%" (
  echo [SETUP] First source run: installing dependencies...
  echo [初始化] 首次源码运行：正在安装依赖...
  call npm install || (set "EXITCODE=1" & goto :finish)
  echo [SETUP] Installing the matching Playwright Chromium...
  echo [初始化] 正在安装匹配版本的 Playwright Chromium...
  call npx playwright install chromium || (set "EXITCODE=1" & goto :finish)
  >"%SETUP_MARKER%" echo Pinterest HD Exporter v1.0.0 source setup complete
)

node "%~dp0src\cli.mjs" %*
set "EXITCODE=%ERRORLEVEL%"

:finish
if not defined EXITCODE set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" (
  echo.
  echo [ERROR] Program exited with code %EXITCODE%. / 程序退出，错误代码 %EXITCODE%。
)
if "%~1"=="" (
  echo.
  echo Press any key to close / 按任意键关闭...
  pause >nul
)
exit /b %EXITCODE%
