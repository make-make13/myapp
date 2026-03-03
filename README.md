# Music Quiz Studio

Приложение для создания музыкальных викторин из VK профилей.

## Быстрый старт на Windows

### Первая установка (5-15 минут):

1. **Установите требуемое ПО** (один раз):
   - Python 3.8+ с https://www.python.org (отметьте "Add Python to PATH")
   - Node.js с https://nodejs.org (LTS версия)
   - FFmpeg с https://ffmpeg.org/download.html

2. **Запустите setup.bat** (в папке проекта):
   - Двойной клик на `setup.bat`
   - Дождитесь завершения установки

### Каждый запуск:

Двойной клик на `START.bat` → браузер откроется на http://localhost:3000

## Полная документация

- **[INSTALL.md](INSTALL.md)** - подробная инструкция установки
- **[WINDOWS_SETUP.md](WINDOWS_SETUP.md)** - инструкция для Windows
- **[requirements.txt](requirements.txt)** - зависимости Python

## Функциональность

- 🎵 Загрузка плейлистов VK
- 📊 Сравнение профилей
- ✂️ Создание 30-сек фрагментов
- 🎙️ Удаление вокала через Demucs/FFmpeg
- 🎮 Экспорт в музыкальные викторины
- 📈 Статистика и аналитика

## Требования

- Windows 10/11 (64-bit)
- 4GB RAM (рекомендуется 8GB+)
- 5GB свободного места на диске
- Интернет соединение

## Команды

```bash
# Запуск приложения (разработка)
npm run dev

# Сборка для производства
npm run build

# Проверка типов
npm run lint

# Очистка
npm run clean
```

## Технологический стек

- **Frontend:** React 19 + TypeScript + Vite + Tailwind
- **Backend:** Express + Node.js
- **Audio:** Python 3 + librosa + demucs
- **Export:** PDF, Excel, MP3

## Структура проекта

```
├── src/               # React компоненты и приложение
├── server.ts          # Express backend
├── snippet_maker.py   # Создание фрагментов
├── minus_maker.py     # Удаление вокала
├── setup.bat          # Автоматическая установка
├── START.bat          # Запуск приложения
└── requirements.txt   # Python зависимости
```

## Решение проблем

**Python не найдена?** → Переустановите Python с отмеченной опцией "Add Python to PATH"

**FFmpeg не работает?** → Установите FFmpeg и добавьте его папку bin в переменные окружения PATH

**Больше помощи?** → Смотрите [INSTALL.md](INSTALL.md)

## Безопасность

- Файл `.env` содержит ключи - не делитесь им
- Не коммитьте `.env` в контроль версий
- VK токен в `server.ts` - замените на свой

## Лицензия

MIT
