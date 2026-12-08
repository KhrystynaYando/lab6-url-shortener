// Підключення необхідних модулів і функцій
const express = require('express');
const db = require('../db');
const { isValidHttpUrl, isValidAlias, generateCode, formatLink } = require('../utils');

// Створення маршрутизатора Express
const router = express.Router();

// Маршрути для роботи з усіма короткими посиланнями
router.route('/')

  // Отримання списку всіх коротких посилань
  .get(async (req, res) => {
    const rows = await db.any(
      'SELECT code, original_url, clicks, created_at FROM links ORDER BY created_at DESC'
    );

    res.status(200).json(rows.map(formatLink));
  })

  // Створення нового короткого посилання
  .post(async (req, res) => {
    const { url, alias } = req.body || {};

    // Перевірка коректності переданої URL-адреси
    if (!isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'Некоректна URL-адреса. Очікується http:// або https://' });
    }

    // Перевірка власного короткого коду, якщо його вказав користувач
    if (alias !== undefined && alias !== null && alias !== '') {
      if (!isValidAlias(alias)) {
        return res.status(400).json({
          error: 'Неприпустимий формат alias (дозволено 3-32 символи: латиниця, цифри, _ або -; заборонені службові слова)',
        });
      }

      // Збереження посилання з власним коротким кодом у базі даних
      try {
        const created = await db.one(
          'INSERT INTO links (code, original_url) VALUES ($1, $2) RETURNING code, original_url, clicks, created_at',
          [alias, url]
        );

        return res
          .status(201)
          .location(`/api/links/${created.code}`)
          .json(formatLink(created));

      // Обробка ситуації, коли такий короткий код уже зайнятий
      } catch (err) {
        if (err.code === '23505') {
          return res.status(409).json({ error: 'Запропонований alias уже зайнятий' });
        }
        throw err;
      }
    }

    // Автоматична генерація короткого коду та спроба зберегти посилання
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCode(6);

      try {
        const created = await db.one(
          'INSERT INTO links (code, original_url) VALUES ($1, $2) RETURNING code, original_url, clicks, created_at',
          [code, url]
        );

        return res
          .status(201)
          .location(`/api/links/${created.code}`)
          .json(formatLink(created));

      // Повторна спроба, якщо згенерований код уже існує
      } catch (err) {
        if (err.code !== '23505') throw err;
      }
    }

    // Повернення помилки, якщо не вдалося створити унікальний код за 5 спроб
    return res.status(500).json({ error: 'Не вдалося згенерувати унікальний короткий код' });
  });

// Маршрути для роботи з окремим коротким посиланням за його кодом
router.route('/:code')

  // Отримання інформації про конкретне коротке посилання
  .get(async (req, res) => {
    const row = await db.oneOrNone(
      'SELECT code, original_url, clicks, created_at FROM links WHERE code = $1',
      [req.params.code]
    );

    // Перевірка, чи існує посилання з таким кодом
    if (!row) {
      return res.status(404).json({ error: 'Посилання з таким кодом не знайдено' });
    }

    res.status(200).json(formatLink(row));
  })

  // Оновлення оригінальної URL-адреси короткого посилання
  .patch(async (req, res) => {
    const { url } = req.body || {};

    // Перевірка коректності нової URL-адреси
    if (!isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'Некоректна нова URL-адреса. Очікується http:// або https://' });
    }

    // Оновлення URL-адреси в базі даних
    const updated = await db.oneOrNone(
      'UPDATE links SET original_url = $1 WHERE code = $2 RETURNING code, original_url, clicks, created_at',
      [url, req.params.code]
    );

    // Перевірка, чи знайдено посилання для оновлення
    if (!updated) {
      return res.status(404).json({ error: 'Посилання з таким кодом не знайдено' });
    }

    res.status(200).json(formatLink(updated));
  })

  // Видалення короткого посилання
  .delete(async (req, res) => {
    const result = await db.result(
      'DELETE FROM links WHERE code = $1',
      [req.params.code]
    );

    // Перевірка, чи було знайдено та видалено посилання
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Посилання з таким кодом не знайдено' });
    }

    // Підтвердження успішного видалення без повернення тіла відповіді
    res.sendStatus(204);
  });

// Експорт маршрутизатора для підключення в основному файлі сервера
module.exports = router;