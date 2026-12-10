/**
 * Логика веб-интерфейса генератора паролей.
 */

import {
  generatePassword,
  estimateEntropyBits,
  getStrength,
  SET_KEYS,
  MIN_LENGTH,
  MAX_LENGTH,
} from './password.js';

const els = {
  password: document.getElementById('password'),
  copy: document.getElementById('copy'),
  regenerate: document.getElementById('regenerate'),
  length: document.getElementById('length'),
  lengthValue: document.getElementById('length-value'),
  strengthLabel: document.getElementById('strength-label'),
  strengthBits: document.getElementById('strength-bits'),
  strengthFill: document.getElementById('strength-fill'),
  excludeAmbiguous: document.getElementById('exclude-ambiguous'),
  toast: document.getElementById('toast'),
};

for (const key of SET_KEYS) {
  els[key] = document.getElementById(key);
}

let toastTimer = 0;

/** Склонение существительного при числительном: 1 бит / 2 бита / 5 бит. */
function pluralize(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
}

function currentOptions() {
  const options = {
    length: Number(els.length.value),
    excludeAmbiguous: els.excludeAmbiguous.checked,
  };
  for (const key of SET_KEYS) {
    options[key] = els[key].checked;
  }
  return options;
}

function updateLengthUI() {
  const value = Number(els.length.value);
  els.lengthValue.textContent = value;
  els.length.setAttribute('aria-valuenow', String(value));
  const percent = ((value - MIN_LENGTH) / (MAX_LENGTH - MIN_LENGTH)) * 100;
  els.length.style.setProperty('--fill', `${percent}%`);
}

function showError(message) {
  els.password.textContent = message;
  els.password.classList.add('error');
  els.copy.disabled = true;
  els.strengthLabel.textContent = '—';
  els.strengthLabel.dataset.level = 'weak';
  els.strengthBits.textContent = '0 бит энтропии';
  els.strengthFill.dataset.level = 'weak';
  els.strengthFill.style.width = '0%';
}

function regenerate() {
  const options = currentOptions();
  try {
    const password = generatePassword(options);
    els.password.textContent = password;
    els.password.classList.remove('error');
    els.copy.disabled = false;

    const bits = estimateEntropyBits(options);
    const strength = getStrength(bits);
    els.strengthLabel.textContent = strength.label;
    els.strengthLabel.dataset.level = strength.level;
    els.strengthBits.textContent =
      `${strength.bits} ${pluralize(strength.bits, 'бит', 'бита', 'бит')} энтропии`;
    els.strengthFill.dataset.level = strength.level;
    els.strengthFill.style.width = `${strength.percent}%`;
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Не удалось сгенерировать пароль');
  }
}

async function copyPassword() {
  const text = els.password.textContent.trim();
  if (!text || els.copy.disabled) return;

  try {
    await navigator.clipboard.writeText(text);
    showToast('Пароль скопирован');
  } catch {
    // Запасной способ для старых браузеров и небезопасного контекста.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast('Пароль скопирован');
    } catch {
      showToast('Не удалось скопировать');
    }
    textarea.remove();
  }
}

/** Не даёт отключить все наборы символов сразу. */
function handleCharsetChange(event) {
  const anyChecked = SET_KEYS.some((key) => els[key].checked);
  if (!anyChecked) {
    event.target.checked = true;
    showToast('Нужен хотя бы один набор символов');
    return;
  }
  regenerate();
}

// --- Обработчики событий ---

els.length.addEventListener('input', () => {
  updateLengthUI();
  regenerate();
});

for (const key of SET_KEYS) {
  els[key].addEventListener('change', handleCharsetChange);
}

els.excludeAmbiguous.addEventListener('change', regenerate);
els.regenerate.addEventListener('click', () => {
  els.regenerate.classList.remove('spin');
  // Перезапуск анимации вращения.
  void els.regenerate.offsetWidth;
  els.regenerate.classList.add('spin');
  regenerate();
});
els.copy.addEventListener('click', copyPassword);

// --- Первичная отрисовка ---

updateLengthUI();
regenerate();
