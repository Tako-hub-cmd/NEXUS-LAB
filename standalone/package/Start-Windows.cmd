@echo off
rem Opens NEXUS-Internal.html in its own window and asks the browser to draw with Direct3D 11.
setlocal
set "PAGE=%~dp0NEXUS-Internal.html"
set "PAGE=%PAGE:\=/%"
set "APP="
for %%P in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe") do if not defined APP if exist %%P set "APP=%%~P"
if not defined APP (
  echo Microsoft Edge or Google Chrome was not found. Opening the default browser.
  start "" "%~dp0NEXUS-Internal.html"
  exit /b
)
start "" "%APP%" --app="file:///%PAGE%" --use-angle=d3d11 --start-maximized --no-first-run --user-data-dir="%LocalAppData%\NexusInternal"
