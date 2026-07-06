@echo off
setlocal

set "CONTAINER_NAME=simple-glb-editor-dev"
set "PORT=5173"

pushd "%~dp0"

where docker >nul 2>nul
if errorlevel 1 (
  echo Docker was not found. Install or start Docker Desktop first.
  popd
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  echo Docker is not running. Start Docker Desktop first.
  popd
  exit /b 1
)

docker ps --format "{{.Names}}" | findstr /x /c:"%CONTAINER_NAME%" >nul
if not errorlevel 1 (
  echo Simple GLB Editor is already running at http://localhost:%PORT%/
  popd
  exit /b 0
)

docker ps -a --format "{{.Names}}" | findstr /x /c:"%CONTAINER_NAME%" >nul
if not errorlevel 1 (
  docker rm "%CONTAINER_NAME%" >nul
)

if not exist "node_modules" (
  echo Installing dependencies in Docker...
  docker run --rm -v "%cd%:/app" -w /app node:24-slim npm install
  if errorlevel 1 (
    echo Dependency install failed.
    popd
    exit /b 1
  )
)

echo Starting Simple GLB Editor at http://localhost:%PORT%/
docker run -d --rm --name "%CONTAINER_NAME%" -p %PORT%:5173 -v "%cd%:/app" -w /app node:24-slim npm run dev -- --host 0.0.0.0
if errorlevel 1 (
  echo Failed to start the dev server.
  popd
  exit /b 1
)

echo.
echo Open http://localhost:%PORT%/
echo Use stop.bat to stop the server.

popd
