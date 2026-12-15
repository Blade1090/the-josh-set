@echo off
rem Operation Perfect Shelf (issue #147): open the local interactive cover review gallery.
rem Serves the repository this file lives in on http://localhost:8124 and opens the review page.
rem Always use port 8124: review progress is saved in the browser per address (host + port). The candidate gallery also
rem saves it to disk (audit-out\perfect-shelf\work\review-progress) through tools\perfect-shelf-review-server.py.
rem "open-cover-review.cmd queue" opens every candidate gallery listed in audit-out\perfect-shelf\work\review-queue.txt.
rem "open-cover-review.cmd tweak [001]" or "open-cover-review.cmd replace [001]" or "rectify [001]" (correction pilot) opens a recovery batch instead.
rem Close the server window to stop it. Export decisions from the page before clearing browser data.
setlocal
set "REPO=%~dp0.."
set "URL=http://localhost:8124/tools/cover-review-gallery.html#review"
set "CAMPAIGN=%~2"
if "%CAMPAIGN%"=="" set "CAMPAIGN=001"
if /i "%~1"=="tweak" set "URL=http://localhost:8124/tools/cover-candidate-gallery.html#batch=tweak-%CAMPAIGN%"
if /i "%~1"=="rectify" set "URL=http://localhost:8124/tools/cover-candidate-gallery.html#batch=rectify-%CAMPAIGN%"
if /i "%~1"=="replace" set "URL=http://localhost:8124/tools/cover-candidate-gallery.html#batch=replace-%CAMPAIGN%"
rem Start the server only if nothing answers on 8124 yet (a second server could not bind the port anyway).
powershell -NoProfile -Command "try{$null=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:8124/__review-progress/replace-001;exit 0}catch{exit 1}" >nul 2>&1
if errorlevel 1 (
  start "ShelfCheck cover review server (close to stop)" /D "%REPO%" python tools\perfect-shelf-review-server.py 8124
  timeout /t 2 /nobreak >nul
)
if /i "%~1"=="queue" (
  for /f "usebackq eol=# tokens=1" %%B in ("%REPO%\audit-out\perfect-shelf\work\review-queue.txt") do (
    start "" "http://localhost:8124/tools/cover-candidate-gallery.html#batch=%%B"
    echo Cover review gallery: http://localhost:8124/tools/cover-candidate-gallery.html#batch=%%B
  )
  goto :done
)
start "" "%URL%"
echo Cover review gallery: %URL%
:done
endlocal
