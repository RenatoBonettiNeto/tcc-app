const { Op } = require('sequelize');
const {
  Cargos,
  Departamentos,
  CargoSkills,
  Skills,
  Funcionarios,
  db
} = require('../config/database');

const STATUS_VALUES = ['Ativo', 'Inativo'];
const MODELO_TRABALHO_VALUES = ['Presencial', 'Hibrido', 'Remoto'];
const REGIME_VALUES = ['CLT', 'PJ', 'Estagio', 'Aprendiz'];
const LIKE_OPERATOR = (typeof db.getDialect === 'function' && db.getDialect() === 'postgres') ? Op.iLike : Op.like;

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function normalizeBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
  }
  return Boolean(value);
}

function removerAcentos(valor) {
  if (typeof valor !== 'string') return valor;
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizarModeloTrabalho(valor) {
  if (!valor || typeof valor !== 'string') return null;
  const trimmed = valor.trim();
  if (!trimmed) return null;
  const normalized = removerAcentos(trimmed).toLowerCase();
  if (normalized === 'presencial') return 'Presencial';
  if (normalized === 'hibrido') return 'Hibrido';
  if (normalized === 'remoto') return 'Remoto';
  return trimmed;
}

function normalizarRegime(valor) {
  if (!valor || typeof valor !== 'string') return null;
  const trimmed = valor.trim();
  if (!trimmed) return null;
  const normalized = removerAcentos(trimmed).toLowerCase();
  if (normalized === 'clt') return 'CLT';
  if (normalized === 'pj') return 'PJ';
  if (normalized === 'estagio') return 'Estagio';
  if (normalized === 'aprendiz') return 'Aprendiz';
  return trimmed;
}

function sanitizeCargoPayload(payload) {
  const sanitized = { ...payload };
  if (sanitized.nome) sanitized.nome = sanitized.nome.trim();
  if (sanitized.descricao) sanitized.descricao = sanitized.descricao.trim();
  if (sanitized.jornada) sanitized.jornada = sanitized.jornada.trim();
  if (sanitized.requisitos_minimos) sanitized.requisitos_minimos = sanitized.requisitos_minimos.trim();
  if (sanitized.requisitos_desejaveis) sanitized.requisitos_desejaveis = sanitized.requisitos_desejaveis.trim();
  if (sanitized.objetivos) sanitized.objetivos = sanitized.objetivos.trim();
  if (sanitized.escolaridade_minima) sanitized.escolaridade_minima = sanitized.escolaridade_minima.trim();
  if (!sanitized.descricao) sanitized.descricao = null;
  if (!sanitized.jornada) sanitized.jornada = null;
  if (!sanitized.requisitos_minimos) sanitized.requisitos_minimos = null;
  if (!sanitized.requisitos_desejaveis) sanitized.requisitos_desejaveis = null;
  if (!sanitized.objetivos) sanitized.objetivos = null;
  if (!sanitized.escolaridade_minima) sanitized.escolaridade_minima = null;
  if (sanitized.departamento_id !== undefined) {
    sanitized.departamento_id = sanitized.departamento_id ? Number(sanitized.departamento_id) : null;
  }
  if (sanitized.tempo_experiencia_meses !== undefined && sanitized.tempo_experiencia_meses !== null && sanitized.tempo_experiencia_meses !== '') {
    const tempo = Number(sanitized.tempo_experiencia_meses);
    sanitized.tempo_experiencia_meses = Number.isNaN(tempo) ? null : tempo;
  } else if (sanitized.tempo_experiencia_meses === '') {
    sanitized.tempo_experiencia_meses = null;
  }
  sanitized.modelo_trabalho = normalizarModeloTrabalho(sanitized.modelo_trabalho);
  sanitized.regime_contratual = normalizarRegime(sanitized.regime_contratual);
  return sanitized;
}

function mapCargoOutput(cargoPlain) {
  if (!cargoPlain || typeof cargoPlain !== 'object') return cargoPlain;
  const out = { ...cargoPlain };
  out.modelo_trabalho = normalizarModeloTrabalho(out.modelo_trabalho) || null;
  out.regime_contratual = normalizarRegime(out.regime_contratual) || null;
  if (out.escolaridade_minima && typeof out.escolaridade_minima === 'string') {
    out.escolaridade_minima = out.escolaridade_minima.trim();
  }
  if (out.requisitos_minimos && typeof out.requisitos_minimos === 'string') {
    out.requisitos_minimos = out.requisitos_minimos.trim();
  }
  if (out.requisitos_desejaveis && typeof out.requisitos_desejaveis === 'string') {
    out.requisitos_desejaveis = out.requisitos_desejaveis.trim();
  }
  if (out.objetivos && typeof out.objetivos === 'string') {
    out.objetivos = out.objetivos.trim();
  }
  if (out.jornada && typeof out.jornada === 'string') {
    out.jornada = out.jornada.trim();
  }
  // Garante tipo numérico
  if (out.tempo_experiencia_meses !== undefined && out.tempo_experiencia_meses !== null) {
    const n = Number(out.tempo_experiencia_meses);
    out.tempo_experiencia_meses = Number.isNaN(n) ? null : n;
  }
  if (Array.isArray(out.skills)) {
    out.skills = out.skills.map(mapCargoSkillOutput);
    out.skills_count = out.skills.length;
  }
  return out;
}

function mapCargoSkillOutput(record) {
  if (!record) return null;
  const plain = record.get ? record.get({ plain: true }) : record;
  return {
    id: plain.id_cargo_skill ?? plain.id,
    cargo_id: plain.cargo_id,
    skill_id: plain.skill_id,
    nivel_minimo: plain.nivel_minimo ? Number(plain.nivel_minimo) : null,
    observacao: plain.observacao || null,
    skill_nome: plain.catalogo?.nome || null,
    skill_descricao: plain.catalogo?.descricao || null
  };
}

async function validarDepartamentoAtivo(departamentoId, transaction) {
  if (departamentoId === undefined || departamentoId === null || departamentoId === '') return null;
  const id = Number(departamentoId);
  if (Number.isNaN(id)) {
    const error = new Error('Departamento informado é inválido.');
    error.status = 400;
    throw error;
  }
  const departamento = await Departamentos.findByPk(id, { transaction });
  if (!departamento || departamento.status !== 'Ativo') {
    const error = new Error('Departamento informado é inválido ou está inativo.');
    error.status = 400;
    throw error;
  }
  return departamento;
}

function validarStatus(status) {
  if (status && !STATUS_VALUES.includes(status)) {
    const error = new Error('Status inválido. Valores permitidos: Ativo ou Inativo.');
    error.status = 400;
    throw error;
  }
}

function validarModeloTrabalho(modelo) {
  const normalizado = normalizarModeloTrabalho(modelo);
  if (modelo && !MODELO_TRABALHO_VALUES.includes(normalizado)) {
    const error = new Error('Modelo de trabalho inválido. Valores permitidos: Presencial, Hibrido ou Remoto.');
    error.status = 400;
    throw error;
  }
  return normalizado;
}

function validarRegime(regime) {
  const normalizado = normalizarRegime(regime);
  if (regime && !REGIME_VALUES.includes(normalizado)) {
    const error = new Error('Regime contratual inválido. Valores permitidos: CLT, PJ, Estagio, Aprendiz.');
    error.status = 400;
    throw error;
  }
  return normalizado;
}

function validarTempoExperiencia(valor) {
  if (valor === null || valor === undefined) return;
  if (!Number.isInteger(valor) || valor < 0 || valor > 600) {
    const error = new Error('Tempo de experiência deve estar entre 0 e 600 meses.');
    error.status = 400;
    throw error;
  }
}

function aplicarBusca(where, q) {
  if (!q) return;
  const termo = `%${q.trim()}%`;
  where.nome = { [LIKE_OPERATOR]: termo };
}

function buildListResponse({ rows, count }, page, pageSize) {
  const items = rows.map((row) => row.get({ plain: true }));
  return {
    items,
    total: count,
    page,
    pageSize
  };
}

async function getCargoById(id, transaction = null, { includeDeleted = false } = {}) {
  const cargo = await Cargos.findByPk(id, {
    transaction,
    paranoid: !includeDeleted,
    include: [
      { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome', 'sigla', 'status'] },
      {
        model: CargoSkills,
        as: 'skills',
        include: [
          { model: Skills, as: 'catalogo', attributes: ['id_skill', 'nome', 'descricao', 'status'] }
        ]
      }
    ]
  });

  if (!cargo) return null;
  return mapCargoOutput(cargo.get({ plain: true }));
}

async function garantirCargoElegivelParaInativacao(id, transaction) {
  const funcionariosCount = await Funcionarios.count({
    where: { cargo_id: id },
    transaction
  });

  if (funcionariosCount > 0) {
    const error = new Error('Não é possível inativar ou excluir um cargo que possui funcionários vinculados.');
    error.status = 400;
    throw error;
  }
}

async function criarCargo(payload, userContext) {
  return db.transaction(async (transaction) => {
    const errors = {};

    if (!payload.nome || !payload.nome.trim()) {
      errors.nome = 'Nome é obrigatório.';
    }

    if (Object.keys(errors).length) {
      const error = new Error('Falha na validação dos dados do cargo.');
      error.status = 400;
      error.errors = errors;
      throw error;
    }

    validarStatus(payload.status);
    const modeloNormalizado = validarModeloTrabalho(payload.modelo_trabalho);
    const regimeNormalizado = validarRegime(payload.regime_contratual);

    const sanitized = sanitizeCargoPayload({
      ...payload,
      modelo_trabalho: modeloNormalizado ?? payload.modelo_trabalho,
      regime_contratual: regimeNormalizado ?? payload.regime_contratual
    });

    await validarDepartamentoAtivo(sanitized.departamento_id, transaction);
    validarTempoExperiencia(sanitized.tempo_experiencia_meses);

    const cargo = await Cargos.create({
      ...sanitized,
      status: sanitized.status || 'Ativo',
      created_by_user_id: userContext?.id || null
    }, { transaction });

    await syncCargoSkills(cargo.id_cargo, payload.skills, transaction);

    return getCargoById(cargo.id_cargo, transaction);
  });
}

async function listarCargos(params = {}) {
  const page = parsePositiveInt(params.page, 1);
  const pageSize = parsePositiveInt(params.perPage || params.per_page, 10);
  const offset = (page - 1) * pageSize;
  const includeDeleted = normalizeBoolean(params.includeDeleted);
  const includeSkills = normalizeBoolean(params.includeSkills);

  const where = {};

  if (params.status) {
    validarStatus(params.status);
    where.status = params.status;
  }

  if (params.departamento_id) {
    const id = Number(params.departamento_id);
    if (Number.isNaN(id)) {
      const error = new Error('Departamento informado é inválido.');
      error.status = 400;
      throw error;
    }
    where.departamento_id = id;
  }

  if (params.modelo_trabalho) {
    validarModeloTrabalho(params.modelo_trabalho);
    where.modelo_trabalho = params.modelo_trabalho;
  }

  aplicarBusca(where, params.q);

  const include = [
    { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome', 'sigla', 'status'] }
  ];

  if (includeSkills) {
    include.push({
      model: CargoSkills,
      as: 'skills',
      include: [{ model: Skills, as: 'catalogo', attributes: ['id_skill', 'nome', 'descricao', 'status'] }]
    });
  }

  const { rows, count } = await Cargos.findAndCountAll({
    where,
    paranoid: !includeDeleted,
    include,
    distinct: true,
    order: [['nome', 'ASC']],
    offset,
    limit: pageSize
  });

  return {
    items: rows.map((row) => mapCargoOutput(row.get({ plain: true }))),
    total: count,
    page,
    pageSize
  };
}

async function atualizarCargo(id, payload) {
  return db.transaction(async (transaction) => {
    const cargo = await Cargos.findByPk(id, { transaction });
    if (!cargo) {
      const error = new Error('Cargo não encontrado.');
      error.status = 404;
      throw error;
    }

    validarStatus(payload.status);
    const modeloNormalizado = validarModeloTrabalho(payload.modelo_trabalho);
    const regimeNormalizado = validarRegime(payload.regime_contratual);

    const updates = sanitizeCargoPayload({
      ...payload,
      modelo_trabalho: modeloNormalizado ?? payload.modelo_trabalho,
      regime_contratual: regimeNormalizado ?? payload.regime_contratual
    });
    await validarDepartamentoAtivo(updates.departamento_id, transaction);
    validarTempoExperiencia(updates.tempo_experiencia_meses);

    if (updates.status === 'Inativo' && cargo.status !== 'Inativo') {
      await garantirCargoElegivelParaInativacao(id, transaction);
    }

    await cargo.update(updates, { transaction });

    if (payload.skills !== undefined) {
      await syncCargoSkills(id, payload.skills, transaction);
    }
    return getCargoById(id, transaction);
  });
}

async function removerCargo(id) {
  return db.transaction(async (transaction) => {
    const cargo = await Cargos.findByPk(id, { transaction });
    if (!cargo) {
      const error = new Error('Cargo não encontrado.');
      error.status = 404;
      throw error;
    }
    if (cargo.status === 'Inativo') {
      return { message: 'Cargo já está inativo.' };
    }

    await garantirCargoElegivelParaInativacao(id, transaction);

    await cargo.update({ status: 'Inativo' }, { transaction });
    return { message: 'Cargo inativado com sucesso.' };
  });
}

async function excluirCargo(id) {
  return db.transaction(async (transaction) => {
    const cargo = await Cargos.findByPk(id, { transaction });
    if (!cargo) {
      const error = new Error('Cargo não encontrado.');
      error.status = 404;
      throw error;
    }

    await garantirCargoElegivelParaInativacao(id, transaction);

    await cargo.destroy({ force: true, transaction });
    return { message: 'Cargo excluído com sucesso.' };
  });
}

async function restaurarCargo(id) {
  return db.transaction(async (transaction) => {
    const cargo = await Cargos.findByPk(id, { transaction, paranoid: false });
    if (!cargo) {
      const error = new Error('Cargo não encontrado.');
      error.status = 404;
      throw error;
    }
    if (cargo.deleted_at) {
      await cargo.restore({ transaction });
    }

    if (cargo.status !== 'Ativo') {
      await cargo.update({ status: 'Ativo' }, { transaction });
    }

    return getCargoById(id, transaction);
  });
}

module.exports = {
  criarCargo,
  listarCargos,
  getCargoById,
  atualizarCargo,
  removerCargo,
  excluirCargo,
  restaurarCargo
};

function normalizeCargoSkillsInput(rawSkills) {
  if (rawSkills === undefined || rawSkills === null) return [];
  if (!Array.isArray(rawSkills)) {
    const error = new Error('Formato de skills inválido. Informe uma lista de skills.');
    error.status = 400;
    throw error;
  }
  return rawSkills
    .map((entry) => {
      if (entry === null || entry === undefined) return null;
      if (typeof entry === 'number' || (typeof entry === 'string' && entry.trim())) {
        return { skill_id: entry };
      }
      if (typeof entry === 'object' && !Array.isArray(entry)) {
        return {
          skill_id: entry.skill_id ?? entry.skillId ?? entry.id ?? entry.catalogId ?? entry.catalogo_id ?? null,
          nivel_minimo: entry.nivel_minimo ?? entry.nivelMinimo ?? entry.nivel ?? null,
          observacao: entry.observacao ?? entry.note ?? entry.descricao ?? null
        };
      }
      return null;
    })
    .filter(Boolean);
}

async function syncCargoSkills(cargoId, rawSkills, transaction) {
  const normalizedInputs = normalizeCargoSkillsInput(rawSkills);
  const sanitizedInputs = [];
  const seen = new Set();

  for (const input of normalizedInputs) {
    const sanitized = sanitizeCargoSkillPayload(input);
    if (seen.has(sanitized.skill_id)) continue;
    await validarSkillCatalogo(sanitized.skill_id, transaction);
    sanitizedInputs.push(sanitized);
    seen.add(sanitized.skill_id);
  }

  const existingRecords = await CargoSkills.findAll({
    where: { cargo_id: cargoId },
    transaction
  });

  const existingBySkill = new Map(existingRecords.map((record) => [record.skill_id, record]));
  const operations = [];

  sanitizedInputs.forEach((entry) => {
    const record = existingBySkill.get(entry.skill_id);
    if (record) {
      const updates = {};
      if ((record.nivel_minimo || null) !== (entry.nivel_minimo || null)) {
        updates.nivel_minimo = entry.nivel_minimo;
      }
      if ((record.observacao || null) !== (entry.observacao || null)) {
        updates.observacao = entry.observacao;
      }
      if (Object.keys(updates).length) {
        operations.push(record.update(updates, { transaction }));
      }
      existingBySkill.delete(entry.skill_id);
    } else {
      operations.push(CargoSkills.create({
        cargo_id: cargoId,
        ...entry
      }, { transaction }));
    }
  });

  existingBySkill.forEach((record) => {
    operations.push(record.destroy({ transaction }));
  });

  if (operations.length) {
    await Promise.all(operations);
  }
}
async function validarSkillCatalogo(skillId, transaction) {
  const id = Number(skillId);
  if (!id || Number.isNaN(id)) {
    const error = new Error('Skill informada é inválida.');
    error.status = 400;
    throw error;
  }
  const skill = await Skills.findByPk(id, { transaction });
  if (!skill) {
    const error = new Error('Skill informada não foi encontrada.');
    error.status = 404;
    throw error;
  }
  return skill;
}

function sanitizeCargoSkillPayload(payload = {}) {
  const errors = {};
  const sanitized = {};

  if (!payload.skill_id) {
    errors.skill_id = 'Skill é obrigatória.';
  } else {
    const id = Number(payload.skill_id);
    if (Number.isNaN(id) || id <= 0) {
      errors.skill_id = 'Skill é inválida.';
    } else {
      sanitized.skill_id = id;
    }
  }

  if (payload.nivel_minimo !== undefined && payload.nivel_minimo !== null && payload.nivel_minimo !== '') {
    const nivel = Number(payload.nivel_minimo);
    if (Number.isNaN(nivel) || nivel < 1 || nivel > 5) {
      errors.nivel_minimo = 'Nível mínimo deve estar entre 1 e 5.';
    } else {
      sanitized.nivel_minimo = nivel;
    }
  } else {
    sanitized.nivel_minimo = null;
  }

  sanitized.observacao = payload.observacao ? payload.observacao.trim() : null;

  if (Object.keys(errors).length) {
    const error = new Error('Falha na validação dos dados da skill do cargo.');
    error.status = 400;
    error.errors = errors;
    throw error;
  }

  return sanitized;
}
