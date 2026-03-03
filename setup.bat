@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo.
echo =====================================================
echo   Установка приложения на Windows
echo =====================================================
echo.

echo Шаг 1: Проверка Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo ОШИБКА: Python не найден в PATH!
    echo Пожалуйста установите Python 3.8+ с https://www.python.org
    echo При установке убедитесь, что выбрали "Add Python to PATH"
    pause
    exit /b 1
)
echo ✓ Python найден

echo.
echo Шаг 2: Проверка Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ОШИБКА: Node.js не найден в PATH!
    echo Пожалуйста установите Node.js с https://nodejs.org
    pause
    exit /b 1
)
echo ✓ Node.js найден

echo.
echo Шаг 3: Проверка FFmpeg...
ffmpeg -version >nul 2>&1
if errorlevel 1 (
    echo ВНИМАНИЕ: FFmpeg не найден в PATH!
    echo Это требуется для обработки аудио
    echo.
    echo Установка FFmpeg:
    echo 1. Скачайте с https://ffmpeg.org/download.html
    echo 2. Разархивируйте в папку (например C:\ffmpeg)
    echo 3. Добавьте C:\ffmpeg\bin в переменную окружения PATH
    echo 4. Перезагрузите компьютер
    echo.
    set /p continue="Продолжить без FFmpeg? (y/n): "
    if /i "!continue!"=="n" (
        exit /b 1
    )
) else (
    echo ✓ FFmpeg найден
)

echo.
echo Шаг 4: Установка зависимостей Node.js...
call npm install
if errorlevel 1 (
    echo ОШИБКА: Не удалось установить Node.js зависимости
    pause
    exit /b 1
)
echo ✓ Node.js зависимости установлены

echo.
echo Шаг 5: Установка Python зависимостей...
echo Это может занять несколько минут (librosa, demucs и др.)...
pip install -r requirements.txt --upgrade
if errorlevel 1 (
    echo ОШИБКА: Не удалось установить Python зависимости
    echo Попробуйте повторить вручную: pip install -r requirements.txt
    pause
    exit /b 1
)
echo ✓ Python зависимости установлены

echo.
echo Шаг 6: Создание файла .env...
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo ✓ Файл .env создан
    echo ВАЖНО: Отредактируйте .env и установите свои значения!
) else (
    echo ✓ Файл .env уже существует
)

echo.
echo =====================================================
echo   Установка завершена успешно!
echo =====================================================
echo.
echo Для запуска приложения:
echo   npm run dev
echo.
echo Приложение откроется на http://localhost:3000
echo.
pause
