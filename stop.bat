@echo off
setlocal

set "CONTAINER_NAME=simple-glb-editor-dev"

docker ps --format "{{.Names}}" | findstr /x /c:"%CONTAINER_NAME%" >nul
if errorlevel 1 (
  echo Simple GLB Editor is not running.
  exit /b 0
)

echo Stopping Simple GLB Editor...
docker stop "%CONTAINER_NAME%" >nul
if errorlevel 1 (
  echo Failed to stop the dev server.
  exit /b 1
)

echo Simple GLB Editor stopped.
