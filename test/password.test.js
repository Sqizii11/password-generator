import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  generatePassword,
  estimateEntropyBits,
  getStrength,
  secureRandomInt,
  CHARSETS,
  AMBIGUOUS_CHARACTERS,
  MIN_LENGTH,
  MAX_LENGTH,
  DEFAULT_LENGTH,
} from '../js/password.js';

const ALL_CHARS = Object.values(CHARSETS).join('');

test('генерирует пароль длиной по умолчанию из допустимых символов', () => {
  const password = generatePassword();
  assert.equal(password.length, DEFAULT_LENGTH);
  for (const ch of password) {
    assert.ok(ALL_CHARS.includes(ch), `недопустимый символ: ${ch}`);
  }
});

test('уважает заданную длину, включая границы', () => {
  for (const length of [MIN_LENGTH, 24, MAX_LENGTH]) {
    assert.equal(generatePassword({ length }).length, length);
  }
});

test('отклоняет некорректную длину', () => {
  for (const length of [0, 3, 129, 3.5, 'abc', NaN, -10]) {
    assert.throws(() => generatePassword({ length }), RangeError);
  }
});

test('требует хотя бы один набор символов', () => {
  assert.throws(
    () =>
      generatePassword({
        uppercase: false,
        lowercase: false,
        digits: false,
        symbols: false,
      }),
    /хотя бы один набор/
  );
});

test('содержит хотя бы один символ из каждого выбранного набора', () => {
  for (let i = 0; i < 50; i++) {
    const password = generatePassword({ length: 12 });
    assert.ok([...password].some((ch) => CHARSETS.uppercase.includes(ch)), 'нет заглавной');
    assert.ok([...password].some((ch) => CHARSETS.lowercase.includes(ch)), 'нет строчной');
    assert.ok([...password].some((ch) => CHARSETS.digits.includes(ch)), 'нет цифры');
    assert.ok([...password].some((ch) => CHARSETS.symbols.includes(ch)), 'нет спецсимвола');
  }
});

test('учитывает только выбранные наборы', () => {
  for (let i = 0; i < 20; i++) {
    const password = generatePassword({
      length: 10,
      uppercase: false,
      symbols: false,
    });
    for (const ch of password) {
      assert.ok((CHARSETS.lowercase + CHARSETS.digits).includes(ch), `лишний символ: ${ch}`);
    }
  }
});

test('исключает похожие символы', () => {
  for (let i = 0; i < 30; i++) {
    const password = generatePassword({ length: MAX_LENGTH, excludeAmbiguous: true });
    for (const ch of password) {
      assert.ok(!AMBIGUOUS_CHARACTERS.includes(ch), `похожий символ просочился: ${ch}`);
    }
  }
});

test('secureRandomInt: значения в диапазоне и не константа', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const value = secureRandomInt(10);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 10);
    seen.add(value);
  }
  assert.ok(seen.size > 5, 'генератор выглядит детерминированным');
});

test('secureRandomInt: отклоняет некорректный max', () => {
  for (const max of [0, -1, 2.5, 0x100000000]) {
    assert.throws(() => secureRandomInt(max), RangeError);
  }
});

test('оценка энтропии соответствует формуле length * log2(alphabet)', () => {
  const bits = estimateEntropyBits({
    length: 10,
    uppercase: false,
    digits: false,
    symbols: false,
  });
  assert.ok(Math.abs(bits - 10 * Math.log2(26)) < 1e-9);

  const full = estimateEntropyBits();
  assert.ok(Math.abs(full - DEFAULT_LENGTH * Math.log2(ALL_CHARS.length)) < 1e-9);
});

test('уровни надёжности по порогам энтропии', () => {
  assert.equal(getStrength(10).level, 'weak');
  assert.equal(getStrength(45).level, 'fair');
  assert.equal(getStrength(65).level, 'good');
  assert.equal(getStrength(100).level, 'strong');
  assert.equal(getStrength(100).percent, 100);
  assert.equal(getStrength(-5).level, 'weak');
});

test('пароли не повторяются подряд', () => {
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    seen.add(generatePassword({ length: 16 }));
  }
  assert.equal(seen.size, 100);
});

test('CLI: генерирует пароли заданной длины и количества', () => {
  const out = execFileSync(process.execPath, ['Generation.js', '-l', '12', '-n', '3'], {
    encoding: 'utf8',
  });
  const passwords = out.trim().split('\n');
  assert.equal(passwords.length, 3);
  for (const password of passwords) {
    assert.equal(password.length, 12);
    for (const ch of password) assert.ok(ALL_CHARS.includes(ch));
  }
});

test('CLI: --no-symbols исключает спецсимволы', () => {
  const out = execFileSync(process.execPath, ['Generation.js', '-l', '32', '--no-symbols'], {
    encoding: 'utf8',
  });
  const password = out.trim();
  assert.equal(password.length, 32);
  for (const ch of password) {
    assert.ok(!CHARSETS.symbols.includes(ch), `спецсимвол просочился: ${ch}`);
  }
});

test('CLI: ошибки возвращают ненулевой код', () => {
  assert.throws(() =>
    execFileSync(process.execPath, ['Generation.js', '-l', '999'], { encoding: 'utf8' })
  );
});
