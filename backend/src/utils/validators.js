const CPF_LENGTH = 11;
const SKILL_LEVEL_MIN = 1;
const SKILL_LEVEL_MAX = 5;
const SKILL_STATUS_VALUES = ['pendente', 'aprovada', 'reprovada'];
const SKILL_DESCRIPTION_MAX_LENGTH = 500;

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

function normalizeSkillStatus(value) {
  if (typeof value !== 'string') return 'pendente';
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'pendente';
  if (!SKILL_STATUS_VALUES.includes(normalized)) return 'pendente';
  return normalized;
}

function sanitizeSkillDescription(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, SKILL_DESCRIPTION_MAX_LENGTH);
}

function normalizeCatalogoId(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return null;
  return number;
}

function buildSkill(nome, options = {}) {
  if (!nome) return null;
  const normalizedNome = typeof nome === 'string' ? nome.trim() : '';
  if (!normalizedNome) return null;

  const {
    nivel = null,
    status = null,
    descricao = null,
    catalogoId = null
  } = options;

  const normalizedNivel = normalizeSkillLevel(nivel);
  const normalizedStatus = normalizeSkillStatus(status);
  const normalizedDescricao = sanitizeSkillDescription(descricao);
  const normalizedCatalogoId = normalizeCatalogoId(catalogoId);

  const skill = {
    nome: normalizedNome,
    nivel: normalizedNivel,
    status: normalizedStatus
  };

  if (normalizedDescricao !== null) {
    skill.descricao = normalizedDescricao;
  }

  if (normalizedCatalogoId !== null) {
    skill.catalogoId = normalizedCatalogoId;
  }

  return skill;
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
  return buildSkill(nome, { nivel });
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
      const skill = buildSkill(nome, {
        nivel: item.nivel,
        status: item.status,
        descricao: item.descricao,
        catalogoId: item.catalogoId ?? item.id ?? item.catalogo_id
      });
      if (skill) normalized.push(skill);
    }
  });

  return normalized;
}

function sanitizeSkillsCollection(input, { limit } = {}) {
  const normalized = normalizeSkills(input);
  if (!Array.isArray(normalized) || !normalized.length) return [];

  const result = [];
  const seen = new Map();

  normalized.forEach((skill) => {
    if (!skill || typeof skill !== 'object') return;
    const nome = typeof skill.nome === 'string' ? skill.nome.trim() : '';
    if (!nome) return;
    const key = nome.toLowerCase();

    const normalizedNivel = normalizeSkillLevel(skill.nivel);
    const normalizedStatus = normalizeSkillStatus(skill.status);
    const normalizedDescricao = sanitizeSkillDescription(skill.descricao);
    const normalizedCatalogoId = normalizeCatalogoId(skill.catalogoId ?? skill.id ?? skill.catalogo_id);

    if (seen.has(key)) {
      const index = seen.get(key);
      const existing = result[index];
      if (normalizedNivel !== null) {
        existing.nivel = normalizedNivel;
      }
      if (normalizedDescricao !== null) {
        existing.descricao = normalizedDescricao;
      }
      if (normalizedCatalogoId !== null) {
        existing.catalogoId = normalizedCatalogoId;
      }
      existing.status = normalizedStatus || existing.status || 'pendente';
      return;
    }

    const entry = {
      nome,
      nivel: normalizedNivel,
      status: normalizedStatus,
      descricao: normalizedDescricao
    };
    if (normalizedCatalogoId !== null) {
      entry.catalogoId = normalizedCatalogoId;
    }

    result.push(entry);
    seen.set(key, result.length - 1);
  });

  if (typeof limit === 'number' && limit > 0 && result.length > limit) {
    return result.slice(0, limit);
  }

  return result;
}

module.exports = {
  sanitizeCPF,
  isValidCPF,
  isValidEmail,
  normalizeSkills,
  normalizeSkillLevel,
  normalizeSkillStatus,
  sanitizeSkillDescription,
  sanitizeSkillsCollection,
  normalizeCatalogoId
};
