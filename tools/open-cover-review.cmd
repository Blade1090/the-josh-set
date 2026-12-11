@echo off
rem Operation Perfect Shelf (issue #147): open the local interactive cover review gallery.
rem Serves the repository this file lives in on http://localhost:8124 and opens the review page.
rem Always use port 8124: review progress is saved in the browser per address (host + port).
rem Close the server window to stop it. Export decisions from the page before clearing browser data.
setlocal
set "REPO=%~dp0.."
set "URL=http://localhost:8124/tools/cover-review-gallery.html#review"
start "ShelfCheck cover review server (close to stop)" /D "%REPO%" python -m http.server 8124 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "%URL%"
echo Cover review gallery: %URL%
endlocal
