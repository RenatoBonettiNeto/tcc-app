const { Op } = require('sequelize');
const { Skills } = require('../config/database');
const { sanitizeSkillDescription } = require('../utils/validators');

const STATUS_VALUES = ['Ativo', 'Inativo'];

function normalizeName(nome) {
  if (typeof nome !== 'string') return '';
  const trimmed = nome.trim();
  if (!trimmed) return '';
  return trimmed.slice(0, 150);
}

function sanitizeSkillPayload(payload = {}) {
  const sanitized = {};
  if (payload.nome !== undefined) {
    sanitized.nome = normalizeName(payload.nome);
  }
  if (payload.descricao !== undefined) {
    sanitized.descricao = sanitizeSkillDescription(payload.descricao);
  }
  return sanitized;
}

function mapSkill(record) {
  if (!record) return null;
  const plain = record.get({ plain: true });
  return {
    id: plain.id_skill,
    nome: plain.nome,
    descricao: plain.descricao || null,
    status: plain.status || 'Ativo'
  };
}

async function assertUniqueName(nome, excludeId = null) {
  if (!nome) return;
  const where = {
    nome: {
      [Op.iLike]: nome
    }
  };
  if (excludeId) {
    where.id_skill = { [Op.ne]: excludeId };
  }
  const existing = await Skills.findOne({ where });
  if (existing) {
    const error = new Error('Já existe uma skill cadastrada com este nome.');
    error.status = 409;
    throw error;
  }
}

async function findByName(nome) {
  const normalizedName = normalizeName(nome);
  if (!normalizedName) return null;
  return Skills.findOne({
    where: {
      nome: {
        [Op.iLike]: normalizedName
      }
    }
  });
}

async function ensureSkill({ nome, descricao }) {
  const normalizedName = normalizeName(nome);
  if (!normalizedName) return null;

  const sanitizedDescricao = sanitizeSkillDescription(descricao);

  let skill = await findByName(normalizedName);
  if (!skill) {
    skill = await Skills.create({
      nome: normalizedName,
      descricao: sanitizedDescricao,
      status: 'Ativo'
    });
    return skill;
  }

  const updates = {};

  if (sanitizedDescricao && sanitizedDescricao !== (skill.descricao || null)) {
    updates.descricao = sanitizedDescricao;
  }

  if (skill.status === 'Inativo') {
    updates.status = 'Ativo';
  }

  if (Object.keys(updates).length) {
    await skill.update(updates);
  }

  return skill;
}

async function ensureSkillsCatalog(skills = []) {
  if (!Array.isArray(skills) || !skills.length) return [];

  const cache = new Map();
  const result = [];

  /* eslint-disable no-await-in-loop */
  for (const raw of skills) {
    if (!raw || typeof raw !== 'object') continue;
    const nome = normalizeName(raw.nome);
    if (!nome) continue;
    const key = nome.toLowerCase();

    let record = null;
    if (typeof raw.catalogoId === 'number' && raw.catalogoId > 0) {
      record = await Skills.findByPk(raw.catalogoId);
    }

    if (!record && cache.has(key)) {
      record = cache.get(key);
    }

    if (!record) {
      record = await ensureSkill({ nome, descricao: raw.descricao });
      if (!record) continue;
    } else {
      const sanitizedDescricao = sanitizeSkillDescription(raw.descricao);
      const updates = {};
      if (sanitizedDescricao && sanitizedDescricao !== (record.descricao || null)) {
        updates.descricao = sanitizedDescricao;
      }
      if (record.status === 'Inativo') {
        updates.status = 'Ativo';
      }
      if (Object.keys(updates).length) {
        await record.update(updates);
      }
    }

    cache.set(key, record);

    const descricaoFinal = record.descricao || sanitizeSkillDescription(raw.descricao);

    result.push({
      ...raw,
      nome,
      catalogoId: record.id_skill,
      descricao: descricaoFinal || null
    });
  }
  /* eslint-enable no-await-in-loop */

  return result;
}

function buildSearchWhere({ search, status }) {
  const where = {};

  if (search) {
    const normalizedSearch = search.trim();
    if (normalizedSearch) {
      where[Op.or] = [
        { nome: { [Op.iLike]: `%${normalizedSearch}%` } },
        { descricao: { [Op.iLike]: `%${normalizedSearch}%` } }
      ];
    }
  }

  if (status) {
    if (!STATUS_VALUES.includes(status)) {
      const error = new Error('Status inválido. Valores permitidos: Ativo ou Inativo.');
      error.status = 400;
      throw error;
    }
    where.status = status;
  }

  return where;
}

function normalizePagination(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return fallback;
  return parsed;
}

async function listSkills(params = {}) {
  const page = normalizePagination(params.page, 1);
  const pageSize = normalizePagination(params.per_page ?? params.perPage, 10);
  const where = buildSearchWhere({ search: params.search ?? params.q, status: params.status });

  const { rows, count } = await Skills.findAndCountAll({
    where,
    order: [['nome', 'ASC']],
    offset: (page - 1) * pageSize,
    limit: pageSize
  });

  return {
    items: rows.map(mapSkill),
    total: count,
    page,
    pageSize
  };
}

async function listAll(params = {}) {
  const where = buildSearchWhere({ search: params.search ?? params.q, status: params.status });
  const records = await Skills.findAll({
    where,
    order: [['nome', 'ASC']]
  });
  return records.map(mapSkill);
}

async function getSkillById(id) {
  const record = await Skills.findByPk(id);
  if (!record) return null;
  return mapSkill(record);
}

async function criarSkill(payload) {
  const { nome, descricao } = sanitizeSkillPayload(payload);
  if (!nome) {
    const error = new Error('Nome é obrigatório.');
    error.status = 400;
    throw error;
  }
  await assertUniqueName(nome);
  const registro = await Skills.create({
    nome,
    descricao: descricao || null,
    status: 'Ativo'
  });
  return mapSkill(registro);
}

async function atualizarSkill(id, payload) {
  const registro = await Skills.findByPk(id);
  if (!registro) {
    const error = new Error('Skill não encontrada.');
    error.status = 404;
    throw error;
  }
  const sanitized = sanitizeSkillPayload(payload);
  if (sanitized.nome && sanitized.nome !== registro.nome) {
    await assertUniqueName(sanitized.nome, id);
  }
  await registro.update({
    ...sanitized,
    nome: sanitized.nome || registro.nome
  });
  return mapSkill(registro);
}

async function alterStatus(id, status) {
  if (!STATUS_VALUES.includes(status)) {
    const error = new Error('Status inválido.');
    error.status = 400;
    throw error;
  }
  const registro = await Skills.findByPk(id);
  if (!registro) {
    const error = new Error('Skill não encontrada.');
    error.status = 404;
    throw error;
  }
  if (registro.status === status) {
    return mapSkill(registro);
  }
  await registro.update({ status });
  return mapSkill(registro);
}

async function inativarSkill(id) {
  return alterStatus(id, 'Inativo');
}

async function restaurarSkill(id) {
  return alterStatus(id, 'Ativo');
}

async function excluirSkill(id) {
  const registro = await Skills.findByPk(id);
  if (!registro) {
    const error = new Error('Skill não encontrada.');
    error.status = 404;
    throw error;
  }
  await registro.destroy();
  return true;
}

module.exports = {
  normalizeName,
  ensureSkillsCatalog,
  listAll,
  listSkills,
  getSkillById,
  criarSkill,
  atualizarSkill,
  inativarSkill,
  restaurarSkill,
  excluirSkill
};
