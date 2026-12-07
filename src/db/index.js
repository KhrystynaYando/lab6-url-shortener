require('dotenv').config(); // завантажуємо змінні середовища з файлу .env
const pgp = require('pg-promise')(); // підключаємо бібліотеку pg-promise для роботи з PostgreSQL

const db = pgp({
  host: process.env.DB_HOST, // хост бази даних
  port: Number(process.env.DB_PORT) || 5432, // порт бази даних, за замовчуванням 5432
  database: process.env.DB_NAME, // назва бази даних
  user: process.env.DB_USER, // ім'я користувача бази даних
  password: process.env.DB_PASSWORD, // пароль користувача бази даних
});

module.exports = db;