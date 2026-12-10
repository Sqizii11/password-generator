#!/usr/bin/env node
/**
 * CLI-обёртка генератора паролей.
 *
 * Примеры:
 *   node Generation.js                       # интерактивный режим (спросит длину)
 *   node Generation.js -l 20                 # один пароль длиной 20
 *   node Generation.js -n 5                  # пять паролей подряд
 *   node Generation.js -l 24 -x              # без похожих символов (O/0, l/1…)
 *   node Generation.js --no-symbols --no-digits
 *   node Generation.js -l 16 --show-strength # с оценкой энтропии
 */

import { createInterface } from 'node:readline/promises';
import { stdin, stdout, stderr } from 'node:process';
import {
  generatePassword,
  estimateEntropyBits,
  getStrength,
  MIN_LENGTH,
  MAX_LENGTH,
  DEFAULT_LENGTH,
} from './js/password.js';

const HELP = `
Генератор паролей — криптостойкий ГПСЧ (Web Crypto API).

Использование:
  node Generation.js [опции]

Опции:
  -l, --length <n>       длина пароля (от ${MIN_LENGTH} до ${MAX_LENGTH}, по умолчанию ${DEFAULT_LENGTH})
  -n, --count <n>        количество паролей (по умолчанию 1)
  -x, --exclude-ambiguous  исключить похожие символы (0 O o l 1 I |)
      --no-uppercase     без заглавных букв
      --no-lowercase     без строчных букв
      --no-digits        без цифр
      --no-symbols       без спецсимволов
      --show-strength    показать оценку надёжности
  -h, --help             эта справка

Без аргументов в интерактивном терминале запускается режим вопросов.
`;

function fail(message) {
  stderr.write(`Ошибка: ${message}\n`);
  process.exit(1);
}

function parseIntOption(name, raw) {
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    fail(`опция ${name} требует целое число, получено «${raw}»`);
  }
  return value;
}

function parseArgs(argv) {
  const options = {
    length: DEFAULT_LENGTH,
    count: 1,
    uppercase: true,
    lowercase: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: false,
    showStrength: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '-l':
      case '--length':
        options.length = parseIntOption(arg, argv[++i] ?? '');
        break;
      case '-n':
      case '--count':
        options.count = parseIntOption(arg, argv[++i] ?? '');
        break;
      case '-x':
      case '--exclude-ambiguous':
        options.excludeAmbiguous = true;
        break;
      case '--no-uppercase':
        options.uppercase = false;
        break;
      case '--no-lowercase':
        options.lowercase = false;
        break;
      case '--no-digits':
        options.digits = false;
        break;
      case '--no-symbols':
        options.symbols = false;
        break;
      case '--show-strength':
        options.showStrength = true;
        break;
      case '-h':
      case '--help':
        stdout.write(HELP);
        process.exit(0);
        break;
      default:
        fail(`неизвестная опция «${arg}» (см. --help)`);
    }
  }

  return options;
}

async function interactiveLength() {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await rl.question(
      `Введите длину пароля (${MIN_LENGTH}–${MAX_LENGTH}, по умолчанию ${DEFAULT_LENGTH}): `
    );
    if (answer.trim() === '') return DEFAULT_LENGTH;
    const length = Number(answer.trim());
    if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
      stderr.write(`Некорректная длина — использую ${DEFAULT_LENGTH}.\n`);
      return DEFAULT_LENGTH;
    }
    return length;
  } finally {
    rl.close();
  }
}

async function main() {
  const hasArgs = process.argv.slice(2).length > 0;
  const options = parseArgs(process.argv.slice(2));

  if (!hasArgs && stdin.isTTY) {
    options.length = await interactiveLength();
  }

  try {
    for (let i = 0; i < options.count; i++) {
      const password = generatePassword(options);
      stdout.write(password + '\n');
      if (options.showStrength) {
        const strength = getStrength(estimateEntropyBits(options));
        stderr.write(
          `  → ${strength.label}: ${strength.bits} бит энтропии\n`
        );
      }
    }
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

main();
