
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');

const db = require('./db');
const linksRouter = require('./routes/links');

// Створення Express-сервера та визначення порту
const app = express();
const PORT = process.env.PORT || 8080;

// Читання та парсинг OpenAPI-специфікації з файлу openapi.yaml
const specPath = path.join(__dirname, '..', 'openapi.yaml');
const openApiSpec = YAML.parse(fs.readFileSync(specPath, 'utf8'));

// Створення middleware для логування HTTP-запитів
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

// Підключення middleware для обробки JSON у тілі запитів
app.use(express.json());

// Підключення Swagger UI для перегляду документації API
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Створення маршруту для отримання OpenAPI-специфікації у форматі JSON
app.get('/openapi.json', (req, res) => res.json(openApiSpec));

// Створення маршруту для перевірки стану сервера та підключення до бази даних
app.get('/health', async (req, res) => {
  try {
    await db.one('SELECT 1 AS ok');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// Підключення маршрутизатора для роботи з короткими посиланнями
app.use('/api/links', linksRouter);

// Створення маршруту для перенаправлення за коротким кодом
app.get('/:code', async (req, res) => {
  const row = await db.oneOrNone(
    'UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING original_url',
    [req.params.code]
  );

  // Перевірка наявності короткого посилання в базі даних
  if (!row) {
    return res.status(404).json({ error: 'Коротке посилання не знайдено' });
  }

  // Перенаправлення користувача на оригінальну адресу зі статусом 302
  return res.redirect(302, row.original_url);
});

// Створення обробника для всіх невизначених маршрутів (404 Not Found)
app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не знайдено' });
});

// Створення middleware для централізованої обробки помилок
app.use((err, req, res, next) => {
  // Обробка помилки некоректного JSON
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некоректний формат JSON у тілі запиту' });
  }

  // Виведення інших помилок у консоль та повернення відповіді 500
  console.error(err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

// Запуск Express-сервера на заданому порту
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Swagger UI available at http://localhost:${PORT}/docs`);
});
