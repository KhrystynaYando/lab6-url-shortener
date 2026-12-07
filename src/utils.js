const crypto = require('crypto'); // підключаємо модуль crypto для генерації випадкових байтів щоб створювати унікальні коди для коротких посилань

const RESERVED_CODES = new Set(['api', 'docs', 'health', 'openapi.json']); // список зарезервованих кодів, які не можна використовувати як короткі посилання
const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/; // регулярний вираз для перевірки валідності короткого посилання
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; // алфавіт для генерації коду

function isValidHttpUrl(value) { 
  if (typeof value !== 'string') return false; // перевіряємо, чи є значення рядком
  try {
    const parsed = new URL(value); // намагаємося створити об'єкт URL з рядка
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'; // перевіряємо, чи є протокол http або https
  } catch {
    return false; // якщо рядок не є валідним URL, повертаємо false
  }
}

function isValidAlias(alias) { 
  if (typeof alias !== 'string') return false; // перевіряємо, чи є значення рядком
  if (RESERVED_CODES.has(alias.toLowerCase())) return false; // перевіряємо, чи не є код зарезервованим
  return ALIAS_REGEX.test(alias); // перевіряємо, чи відповідає код регулярному виразу для валідності короткого посилання
}

function generateCode(length = 6) { 
  const bytes = crypto.randomBytes(length); // генеруємо випадкові байти для створення унікального коду
  let result = ''; // створюємо порожній рядок для збереження результату
  for (let i = 0; i < length; i++) { // проходимо по кожному байту і додаємо відповідний символ з алфавіту до результату
    result += ALPHABET[bytes[i] % ALPHABET.length]; // беремо залишок від ділення байта на довжину алфавіту, щоб отримати індекс символу в алфавіті
  }
  return RESERVED_CODES.has(result.toLowerCase()) ? generateCode(length) : result; // перевіряємо, чи не є згенерований код зарезервованим, якщо так, генеруємо новий код
}

function formatLink(row) { // форматування об'єкта посилання для повернення клієнту
  const baseUrl = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, ''); // отримуємо базовий URL з змінної середовища або використовуємо localhost за замовчуванням, видаляючи кінцевий слеш
  return {
    code: row.code, // код короткого посилання
    shortUrl: `${baseUrl}/${row.code}`, // формуємо коротке посилання, додаючи код до базового URL
    originalUrl: row.original_url, // оригінальний URL
    clicks: row.clicks, // кількість кліків по короткому посиланню
    createdAt: row.created_at, // дата створення посилання
  };
}

module.exports = {
  isValidHttpUrl,
  isValidAlias,
  generateCode,
  formatLink,
};