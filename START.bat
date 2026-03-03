@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo.
echo =====================================================
echo   Music Quiz Studio - Запуск приложения
echo =====================================================
echo.

echo Проверка установки зависимостей...
if not exist "node_modules" (
    echo Папка node_modules не найдена!
    echo Пожалуйста запустите setup.bat для установки зависимостей
    pause
    exit /b 1
)

echo.
echo Запуск приложения...
echo Откройте браузер: http://localhost:3000
echo.
echo Для остановки приложения нажмите Ctrl+C
echo.

npm run dev
