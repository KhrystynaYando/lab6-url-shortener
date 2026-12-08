const crypto = require('crypto');

// Константи для перевірки та генерації коротких кодів
const RESERVED_CODES = new Set(['api', 'docs', 'health', 'openapi.json']);
const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

// Перевірка коректності URL-адреси
function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;

  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// Перевірка допустимості власного короткого коду (alias)
function isValidAlias(alias) {
  if (typeof alias !== 'string') return false;
  if (RESERVED_CODES.has(alias.toLowerCase())) return false;

  return ALIAS_REGEX.test(alias);
}

// Генерація випадкового короткого коду
function generateCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let result = '';

  for (let i = 0; i < length; i++) {
    result += ALPHABET[bytes[i] % ALPHABET.length];
  }

  // Перевірка, чи не збігається згенерований код із зарезервованим
  return RESERVED_CODES.has(result.toLowerCase())
    ? generateCode(length)
    : result;
}

// Формування об'єкта посилання для повернення клієнту
function formatLink(row) {
  const baseUrl = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  return {
    code: row.code,
    shortUrl: `${baseUrl}/${row.code}`,
    originalUrl: row.original_url,
    clicks: row.clicks,
    createdAt: row.created_at,
  };
}

// Експорт функцій для використання в інших файлах проєкту
module.exports = {
  isValidHttpUrl,
  isValidAlias,
  generateCode,
  formatLink,
};