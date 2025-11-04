const CPF_LENGTH = 11;
const SKILL_LEVEL_MIN = 1;
const SKILL_LEVEL_MAX = 5;
const DEFAULT_SKILL_LEVEL = 1;

function sanitizeCPF(cpf = '') {
  return cpf.replace(/\D/g, '');
}

function isValidCPF(cpf) {
  const sanitized = sanitizeCPF(cpf);
  if (!sanitized || sanitized.length !== CPF_LENGTH) return false;
  if (/^(\d)\1+$/.test(sanitized)) return false;

  const calcCheckDigit = (base) => {
    let sum = 0;
    for (let i = 0; i < base.length; i += 1) {
      sum += parseInt(base[i], 10) * ((base.length + 1) - i);
    }
    const mod = (sum * 10) % 11;
    return mod === 10 ? 0 : mod;
  };

  const base = sanitized.slice(0, 9);
  const digit1 = calcCheckDigit(base);
  const digit2 = calcCheckDigit(base + digit1);

  return sanitized === `${base}${digit1}${digit2}`;
}

function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeSkillLevel(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const intLevel = Math.trunc(number);
  if (intLevel < SKILL_LEVEL_MIN || intLevel > SKILL_LEVEL_MAX) return null;
  return intLevel;
}

function buildSkill(nome, nivel) {
  if (!nome) return null;
  const level = normalizeSkillLevel(nivel);
  return {
    nome,
    nivel: level !== null ? level : DEFAULT_SKILL_LEVEL
  };
}

function parseSkillString(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let nome = trimmed;
  let nivel = null;
  const colonIndex = trimmed.lastIndexOf(':');
  if (colonIndex > -1) {
    const potentialLevel = trimmed.slice(colonIndex + 1).trim();
    const potentialNome = trimmed.slice(0, colonIndex).trim();
    if (potentialNome) {
      const normalizedLevel = normalizeSkillLevel(potentialLevel);
      if (normalizedLevel !== null) {
        nome = potentialNome;
        nivel = normalizedLevel;
      }
    }
  }
  return buildSkill(nome, nivel);
}

function normalizeSkills(input) {
  if (!input) return [];

  let parsed = input;

  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch (err) {
      parsed = [input];
    }
  }

  if (!Array.isArray(parsed)) {
    parsed = [parsed];
  }

  const normalized = [];

  parsed.forEach((item) => {
    if (typeof item === 'string') {
      const skill = parseSkillString(item);
      if (skill) normalized.push(skill);
      return;
    }

    if (item && typeof item === 'object') {
      const nome = typeof item.nome === 'string' ? item.nome.trim() : '';
      if (!nome) return;
      const skill = buildSkill(nome, item.nivel);
      if (skill) normalized.push(skill);
    }
  });

  return normalized;
}

module.exports = {
  sanitizeCPF,
  isValidCPF,
  isValidEmail,
  normalizeSkills,
  normalizeSkillLevel
};
