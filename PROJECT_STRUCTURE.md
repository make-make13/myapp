# Структура проекта Music Quiz Studio

## Обзор

```
project/
├── src/                    # React приложение (frontend)
│   ├── main.tsx           # Точка входа
│   ├── App.tsx            # Главный компонент
│   └── index.css          # Глобальные стили
│
├── server.ts              # Express сервер (backend)
├── vite.config.ts         # Конфигурация Vite
├── tsconfig.json          # Конфигурация TypeScript
│
├── snippet_maker.py       # Python: создание фрагментов
├── minus_maker.py         # Python: удаление вокала
├── requirements.txt       # Python зависимости
│
├── package.json           # Node.js зависимости
├── package-lock.json      # Lockfile npm
│
├── setup.bat              # Автоматическая установка (Windows)
├── START.bat              # Запуск приложения (Windows)
│
├── index.html             # HTML шаблон
├── .env                   # Переменные окружения (не коммитить!)
├── .env.example           # Пример .env
│
├── README.md              # Основная документация
├── INSTALL.md             # Инструкция установки
├── WINDOWS_SETUP.md       # Windows специфика
├── FAQ.md                 # Часто задаваемые вопросы
├── PROJECT_STRUCTURE.md   # Этот файл
│
├── dist/                  # Собранное приложение (после npm run build)
├── node_modules/          # Node.js пакеты (создается после npm install)
│
├── Profile/               # Загруженные профили VK
│   └── Фамилия[ID]/
│       ├── data.json      # Данные профиля и треки
│       ├── avatar.jpg     # Аватар пользователя
│       └── report.pdf     # PDF отчет с треками
│
├── Music/                 # Скачанные MP3 треки
│   └── [ИмяПапки]/
│       └── *.mp3          # Полные треки
│
├── snippet/               # 30-секундные фрагменты
│   └── [ИмяПапки]/
│       └── *.wav          # Фрагменты треков
│
├── finish/                # Результаты обработки (минус + оригинал)
│   └── [ИмяПапки]/
│       ├── 001_*.wav      # Минус (вопрос для викторины)
│       └── 002_*.wav      # Оригинал (ответ для викторины)
│
└── Sravnenie/             # Результаты сравнения плейлистов
    ├── *.json             # Данные сравнения
    └── *.pdf              # PDF отчеты
```

## Ключевые компоненты

### Frontend (React + TypeScript)

**src/main.tsx**
- Точка входа приложения
- Инициализация React

**src/App.tsx**
- Главный компонент
- Управление состоянием (профили, аналитика)
- Интерфейс загрузки VK профилей
- Отображение статистики

**src/index.css**
- Глобальные стили
- Tailwind конфигурация

### Backend (Express + Node.js)

**server.ts** - основной файл сервера:

| API Endpoint | Метод | Описание |
|---|---|---|
| `/api/profiles` | GET | Список всех загруженных профилей |
| `/api/profiles/:id` | GET | Данные конкретного профиля |
| `/api/profiles/:id/export/pdf` | GET | Скачать PDF отчет |
| `/api/profiles/:id/export/excel` | GET | Скачать Excel таблицу |
| `/api/vk/fetch` | POST | Загрузить профиль из VK |
| `/api/analytics` | GET | Статистика и аналитика |
| `/api/compare` | POST | Сравнить профили |
| `/api/compare/save` | POST | Сохранить результат сравнения |
| `/api/comparisons` | GET | Список сравнений |
| `/api/comparisons/:id/pdf` | GET | Скачать PDF сравнения |
| `/api/music/folders` | GET | Список загруженных треков |
| `/api/music/folders/:name` | GET | Треки в папке |
| `/api/music/play/:folder/:file` | GET | Воспроизведение трека |
| `/api/snippets/create/:folder` | GET | Создать фрагменты (SSE) |
| `/api/snippets/folders` | GET | Папки фрагментов |
| `/api/make-minus` | GET | Удалить вокал (SSE) |
| `/api/finish-folders` | GET | Папки результатов |
| `/api/quizzly-upload` | GET | Загрузить в Quizzly (SSE) |
| `/api/install-deps` | GET | Установить Python зависимости (SSE) |

### Python скрипты

**snippet_maker.py**
- Входные параметры: `<input_mp3> <output_wav>`
- Создает 30-секундный фрагмент из трека
- Использует librosa для анализа и поиска припева
- Выходной формат: WAV

**minus_maker.py**
- Входные параметры: `<snippets_dir> <finish_dir>`
- Обрабатывает все .mp3/.wav файлы
- Использует demucs для разделения на вокал/инструментал
- Fallback: FFmpeg mid-side cancellation
- Выходной формат: WAV с нумерацией

### Конфигурационные файлы

**package.json**
- Node.js зависимости
- NPM скрипты (dev, build, lint, clean)
- Информация о проекте

**requirements.txt**
- numpy - математические операции
- librosa - обработка аудио
- scipy - цифровая обработка сигналов
- soundfile - чтение/запись аудио файлов
- demucs - разделение источников аудио

**vite.config.ts**
- Конфигурация Vite сборщика
- Плагины React и Tailwind
- Порт разработки

**tsconfig.json**
- Конфигурация TypeScript
- Целевой формат и модули
- Пути для импорта

**.env и .env.example**
- Переменные окружения
- Ключи доступа к сервисам (Supabase)
- Никогда не коммитьте .env!

**index.html**
- HTML шаблон
- Входная точка для React

## Директории данных

### Profile/
Хранит загруженные профили VK

```
Profile/
└── Иванов123456/
    ├── data.json (структура):
    │   {
    │     "user": {
    │       "id": 123456,
    │       "first_name": "Иван",
    │       "last_name": "Иванов",
    │       "photo_max_orig": "https://..."
    │     },
    │     "tracks": [
    │       {
    │         "artist": "Исполнитель",
    │         "title": "Название",
    │         "duration": 180,
    │         "url": "https://..."
    │       }
    │     ]
    │   }
    ├── avatar.jpg
    └── report.pdf
```

### Music/
Полные скачанные треки (MP3)

```
Music/
└── Иванов123456/
    ├── Исполнитель - Название.mp3
    ├── ...
```

### snippet/
30-секундные фрагменты (WAV)

```
snippet/
└── Иванов123456/
    ├── Исполнитель - Название.wav
    └── ...
```

### finish/
Пары вопрос/ответ для викторин (WAV)

```
finish/
└── Иванов123456/
    ├── 001_Исполнитель - Название.wav (минус)
    ├── 002_Исполнитель - Название.wav (оригинал)
    ├── 003_...
```

**Нумерация:**
- Нечетные номера (001, 003, 005...): минус/вопрос
- Четные номера (002, 004, 006...): оригинал/ответ

### Sravnenie/
Результаты сравнения профилей

```
Sravnenie/
├── Иванов_Петров_1234567890.json
├── Иванов_Петров_1234567890.pdf
```

## Технологический стек

### Frontend
- **React 19** - UI фреймворк
- **TypeScript** - типизация JavaScript
- **Vite** - сборщик (очень быстрый)
- **Tailwind CSS** - утилиты стилей
- **Lucide React** - иконки
- **Motion** - анимации
- **Recharts** - графики

### Backend
- **Express** - веб-фреймворк
- **Node.js** - runtime
- **pdfkit** - генерация PDF
- **xlsx** - работа с Excel
- **string-similarity** - алгоритм поиска похожих строк

### Python
- **librosa** - обработка аудио, анализ музыки
- **demucs** - разделение вокал/инструментал
- **scipy** - научные вычисления
- **numpy** - работа с массивами
- **soundfile** - чтение/запись WAV

### Инструменты
- **npm** - менеджер пакетов Node.js
- **pip** - менеджер пакетов Python
- **tsx** - TypeScript executor
- **FFmpeg** - обработка мультимедиа

## Поток данных

```
VK Профиль
    ↓
[POST /api/vk/fetch]
    ↓
Fetch VK API → Скачать треки → Удалить дубликаты
    ↓
Сохранить в Profile/ → JSON + PDF + Avatar
    ↓
Приложение отображает в интерфейсе
    ↓
Пользователь выбирает действие:
    ├→ [Сравнить] → /api/compare → JSON + PDF в Sravnenie/
    ├→ [Скачать музыку] → /api/audio/download → Music/
    ├→ [Создать фрагменты] → /api/snippets/create → Python → snippet/
    ├→ [Удалить вокал] → /api/make-minus → Python → finish/
    └→ [Загрузить в Quizzly] → /api/quizzly-upload → API Quizzly
```

## Безопасность данных

- **Профили** хранятся локально в папке Profile/
- **Треки** не шифруются (локальное хранилище)
- **VK токен** в коде - замените на свой
- **.env файл** содержит ключи - не коммитьте
- **HTTPS** только для внешних API (VK)

## Производительность

### Оптимизации
- SSE (Server-Sent Events) для длительных операций
- Кэширование завантажених данных
- Параллельная обработка API запросов
- Локальное хранилище данных

### Узкие места
- Python обработка (librosa, demucs) - медленная
- Первый запуск деmucs (скачивание моделей)
- Большие объемы данных (>10k треков)

## Развертывание

### Локальное развертывание (текущее состояние)
- Разработка: `npm run dev`
- Сборка: `npm run build`
- Результат: папка `dist/` с готовым приложением

### Развертывание на сервере
1. Установите Node.js и Python на сервер
2. `npm install` и `pip install -r requirements.txt`
3. `npm run build`
4. Используйте `dist/` как статические файлы
5. Запустите Express сервер

## Будущие улучшения

- Миграция на Supabase для хранения (уже доступно)
- Веб-интерфейс для управления базой данных
- Параллельная обработка аудио
- Прямая интеграция с Quizzly
- Экспорт в другие форматы (Spotify, YouTube Music)
- Веб-версия без локального Python

## Ссылки на документацию

- [React](https://react.dev/)
- [Express](https://expressjs.com/)
- [Vite](https://vitejs.dev/)
- [librosa](https://librosa.org/)
- [Demucs](https://github.com/facebookresearch/demucs)
- [Tailwind CSS](https://tailwindcss.com/)

