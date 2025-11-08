const { Op } = require('sequelize');
const { Skills } = require('../config/database');
const { sanitizeSkillDescription } = require('../utils/validators');

function normalizeName(nome) {
  if (typeof nome !== 'string') return '';
  const trimmed = nome.trim();
  if (!trimmed) return '';
  return trimmed.slice(0, 150);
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

async function createSkill(nome, descricao) {
  const normalizedName = normalizeName(nome);
  if (!normalizedName) return null;
  const sanitizedDescricao = sanitizeSkillDescription(descricao);
  const novo = await Skills.create({
    nome: normalizedName,
    descricao: sanitizedDescricao
  });
  return novo;
}

async function ensureSkill({ nome, descricao }) {
  const normalizedName = normalizeName(nome);
  if (!normalizedName) return null;

  const sanitizedDescricao = sanitizeSkillDescription(descricao);

  let skill = await findByName(normalizedName);
  if (!skill) {
    skill = await createSkill(normalizedName, sanitizedDescricao);
    return skill;
  }

  const currentDescricao = skill.descricao || null;
  if (sanitizedDescricao && sanitizedDescricao !== currentDescricao) {
    skill.descricao = sanitizedDescricao;
    await skill.save();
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
      const currentDescricao = record.descricao || null;
      if (sanitizedDescricao && sanitizedDescricao !== currentDescricao) {
        record.descricao = sanitizedDescricao;
        await record.save();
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

async function listAll({ search } = {}) {
  const where = {};
  if (search) {
    const normalizedSearch = search.trim();
    if (normalizedSearch) {
      where[Op.or] = [
        {
          nome: {
            [Op.iLike]: `%${normalizedSearch}%`
          }
        },
        {
          descricao: {
            [Op.iLike]: `%${normalizedSearch}%`
          }
        }
      ];
    }
  }

  const records = await Skills.findAll({
    where,
    order: [['nome', 'ASC']]
  });

  return records.map((record) => {
    const plain = record.get({ plain: true });
    return {
      id: plain.id_skill,
      nome: plain.nome,
      descricao: plain.descricao || null
    };
  });
}

module.exports = {
  ensureSkillsCatalog,
  listAll,
  normalizeName
};
