require('dotenv').config(); // завантажуємо змінні середовища з файлу .env
const fs = require('fs'); 
const path = require('path');
const express = require('express'); // підключаємо бібліотеку express для створення веб-сервера
const YAML = require('yaml'); // підключаємо бібліотеку yaml для парсингу файлу openapi.yaml
const swaggerUi = require('swagger-ui-express'); // підключаємо бібліотеку swagger-ui-express для відображення документації API у веб-браузері

const db = require('./db'); // підключаємо модуль для роботи з базою даних PostgreSQL
const linksRouter = require('./routes/links'); // підключаємо маршрутизатор для обробки запитів до /api/links

const app = express(); // створюємо екземпляр веб-сервера express
const PORT = process.env.PORT || 8080; // встановлюємо порт для веб-сервера, використовуючи змінну середовища PORT або 8080 за замовчуванням

const specPath = path.join(__dirname, '..', 'openapi.yaml'); // визначаємо шлях до файлу openapi.yaml, який містить специфікацію API
const openApiSpec = YAML.parse(fs.readFileSync(specPath, 'utf8')); // читаємо та парсимо файл openapi.yaml, щоб отримати об'єкт специфікації API

app.use((req, res, next) => { // app.use() використовується для підключення проміжного програмного забезпечення (middleware) до веб-сервера express.
  const start = Date.now(); // зберігаємо час початку обробки запиту, щоб виміряти час виконання запиту
  res.on('finish', () => { // додаємо обробник події 'finish' для відповіді, щоб вивести інформацію про запит після його завершення
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`); 
  });
  next(); // викликаємо next(), щоб передати управління наступному проміжному програмному забезпеченню або маршруту у ланцюжку обробки запиту
});
app.use(express.json()); // підключаємо middleware express.json() для автоматичного розбору JSON у тілі запиту та доступу до нього через req.body

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));// підключаємо middleware swagger-ui-express для відображення документації API у веб-браузері за адресою /docs.
app.get('/openapi.json', (req, res) => res.json(openApiSpec)); // створюємо маршрут GET /openapi.json, який повертає специфікацію API у форматі JSON, щоб клієнти могли отримати її безпосередньо

app.get('/health', async (req, res) => { // створюємо маршрут GET /health для перевірки стану сервера та підключення до бази даних
  try {
    await db.one('SELECT 1 AS ok'); // виконуємо простий SQL-запит до бази даних, щоб перевірити, чи підключення до неї успішне
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/links', linksRouter); // підключаємо маршрутизатор linksRouter для обробки запитів до /api/links, що дозволяє створювати та отримувати короткі посилання через API

app.get('/:code', async (req, res) => { // створюємо маршрут GET /:code для обробки запитів на короткі посилання, де :code є динамічним параметром, що представляє код короткого посилання
  const row = await db.oneOrNone( // виконуємо SQL-запит до бази даних, щоб знайти рядок з таблиці links, де code відповідає значенню req.params.code. Якщо рядок не знайдено, повертається null.
    'UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING original_url', // SQL-запит оновлює кількість кліків (clicks) для відповідного коду короткого посилання та повертає оригінальний URL (original_url) для редиректу.
    [req.params.code] // передаємо значення коду короткого посилання як параметр до SQL-запиту, щоб уникнути SQL-ін'єкцій та забезпечити безпеку запиту
  );

  if (!row) { // перевіряємо, чи знайдено рядок у базі даних. Якщо row є null, це означає, що коротке посилання з таким кодом не існує.
    return res.status(404).json({ error: 'Коротке посилання не знайдено' });
  }

  return res.redirect(302, row.original_url);
});

app.use((req, res) => { // обробник для всіх невизначених маршрутів, який повертає помилку 404 Not Found у форматі JSON
  res.status(404).json({ error: 'Маршрут не знайдено' });
});

app.use((err, req, res, next) => { // обробник помилок, який перехоплює будь-які помилки, що виникають під час обробки запитів, і повертає відповідь з кодом 500 Internal Server Error у форматі JSON
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некоректний формат JSON у тілі запиту' });
  }
  console.error(err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Swagger UI available at http://localhost:${PORT}/docs`);
});