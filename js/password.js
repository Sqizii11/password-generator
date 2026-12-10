/**
 * Криптостойкий генератор паролей.
 *
 * Работает в браузере и в Node.js 18+: использует Web Crypto API
 * (globalThis.crypto.getRandomValues), поэтому случайные значения
 * пригодны для генерации секретов, в отличие от Math.random().
 */

export const MIN_LENGTH = 4;
export const MAX_LENGTH = 128;
export const DEFAULT_LENGTH = 16;

/** Доступные наборы символов. */
export const CHARSETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()_+[]{}|;:,.<>?',
};

/** Символы, которые легко перепутать при вводе вручную (O/0, l/1/I, | и т.п.). */
export const AMBIGUOUS_CHARACTERS = "0OoIl1|`'\"";

/** Ключи наборов в порядке их учёта. */
export const SET_KEYS = ['uppercase', 'lowercase', 'digits', 'symbols'];

export const DEFAULT_OPTIONS = Object.freeze({
  length: DEFAULT_LENGTH,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: false,
});

function webCrypto() {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error(
      'Недоступен криптографический ГПСЧ (Web Crypto API). Генерация пароля небезопасна.'
    );
  }
  return cryptoObj;
}

/**
 * Случайное целое в диапазоне [0, max) без модулярного смещения.
 * Используется rejection sampling: значения из «хвоста» 32-битного
 * диапазона, не делящиеся нацело на max, отбрасываются.
 */
export function secureRandomInt(max) {
  if (!Number.isInteger(max) || max <= 0 || max > 0xffffffff) {
    throw new RangeError('max должен быть целым числом от 1 до 2^32-1');
  }
  const cryptoObj = webCrypto();
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let value;
  do {
    cryptoObj.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % max;
}

function randomChar(characters) {
  return characters[secureRandomInt(characters.length)];
}

function shuffleInPlace(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function normalizeOptions(options) {
  return { ...DEFAULT_OPTIONS, ...options };
}

/** Собирает активные наборы символов с учётом исключения похожих символов. */
function buildSets(options) {
  const sets = [];
  for (const key of SET_KEYS) {
    if (!options[key]) continue;
    let chars = CHARSETS[key];
    if (options.excludeAmbiguous) {
      chars = [...chars].filter((ch) => !AMBIGUOUS_CHARACTERS.includes(ch)).join('');
    }
    if (chars.length > 0) sets.push(chars);
  }
  return sets;
}

function assertOptions(options) {
  const length = Number(options.length);
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new RangeError(
      `Длина пароля должна быть целым числом от ${MIN_LENGTH} до ${MAX_LENGTH}`
    );
  }
  const sets = buildSets(options);
  if (sets.length === 0) {
    throw new Error('Нужно выбрать хотя бы один набор символов');
  }
  return { length, sets };
}

/**
 * Генерирует пароль.
 *
 * @param {object} [options]
 * @param {number} [options.length=16]        длина пароля (4–128)
 * @param {boolean} [options.uppercase=true]  заглавные A–Z
 * @param {boolean} [options.lowercase=true]  строчные a–z
 * @param {boolean} [options.digits=true]     цифры 0–9
 * @param {boolean} [options.symbols=true]    спецсимволы
 * @param {boolean} [options.excludeAmbiguous=false] исключить похожие символы
 * @returns {string} пароль
 */
export function generatePassword(options = {}) {
  const opts = normalizeOptions(options);
  const { length, sets } = assertOptions(opts);
  const pool = sets.join('');

  const chars = [];
  // Гарантируем хотя бы один символ из каждого выбранного набора,
  // чтобы пароль не «выпал» из настроек пользователя.
  if (length >= sets.length) {
    for (const set of sets) chars.push(randomChar(set));
  }
  while (chars.length < length) chars.push(randomChar(pool));
  shuffleInPlace(chars);
  return chars.join('');
}

/**
 * Оценивает энтропию пароля в битах по заданным настройкам:
 * length * log2(размер алфавита).
 *
 * @returns {number} энтропия в битах (0, если настройки некорректны)
 */
export function estimateEntropyBits(options = {}) {
  const opts = normalizeOptions(options);
  const length = Number(opts.length);
  const sets = buildSets(opts);
  if (!Number.isInteger(length) || length <= 0 || sets.length === 0) return 0;
  return length * Math.log2(sets.join('').length);
}

/**
 * Оценивает надёжность по количеству бит энтропии.
 *
 * @param {number} entropyBits
 * @returns {{level: 'weak'|'fair'|'good'|'strong', label: string, bits: number, percent: number}}
 */
export function getStrength(entropyBits) {
  const bits = Math.max(0, Number(entropyBits) || 0);

  let level;
  let label;
  if (bits < 40) {
    level = 'weak';
    label = 'Слабый';
  } else if (bits < 60) {
    level = 'fair';
    label = 'Средний';
  } else if (bits < 80) {
    level = 'good';
    label = 'Хороший';
  } else {
    level = 'strong';
    label = 'Надёжный';
  }

  return {
    level,
    label,
    bits: Math.round(bits),
    percent: Math.min(100, Math.max(0, Math.round(bits))),
  };
}
