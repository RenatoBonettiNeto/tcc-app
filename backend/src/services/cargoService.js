const { Op } = require('sequelize');
const {
  Cargos,
  Departamentos,
  CargoSkills,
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
  if (sanitized.escolaridade_minima) sanitized.escolaridade_minima = sanitized.escolaridade_minima.trim();
  if (!sanitized.descricao) sanitized.descricao = null;
  if (!sanitized.jornada) sanitized.jornada = null;
  if (!sanitized.requisitos_minimos) sanitized.requisitos_minimos = null;
  if (!sanitized.requisitos_desejaveis) sanitized.requisitos_desejaveis = null;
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
  if (out.jornada && typeof out.jornada === 'string') {
    out.jornada = out.jornada.trim();
  }
  // Garante tipo numérico
  if (out.tempo_experiencia_meses !== undefined && out.tempo_experiencia_meses !== null) {
    const n = Number(out.tempo_experiencia_meses);
    out.tempo_experiencia_meses = Number.isNaN(n) ? null : n;
  }
  return out;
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
      { model: CargoSkills, as: 'skills', attributes: ['id_cargo_skill', 'skill', 'nivel_requerido', 'peso', 'obrigatorio', 'observacao'] }
    ],
    order: [[{ model: CargoSkills, as: 'skills' }, 'peso', 'DESC']]
  });

  if (!cargo) return null;
  const plain = mapCargoOutput(cargo.get({ plain: true }));
  plain.skills_count = plain.skills?.length || 0;
  plain.required_skills_count = plain.skills?.filter((skill) => skill.obrigatorio).length || 0;
  return plain;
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

    return getCargoById(cargo.id_cargo, transaction);
  });
}

async function listarCargos(params = {}) {
  const page = parsePositiveInt(params.page, 1);
  const pageSize = parsePositiveInt(params.perPage || params.per_page, 10);
  const offset = (page - 1) * pageSize;
  const includeDeleted = normalizeBoolean(params.includeDeleted);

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

  const { rows, count } = await Cargos.findAndCountAll({
    where,
    paranoid: !includeDeleted,
    include: [
      { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome', 'sigla', 'status'] },
      {
        model: CargoSkills,
        as: 'skills',
        attributes: ['id_cargo_skill'],
        required: false
      }
    ],
    distinct: true,
    order: [['nome', 'ASC']],
    offset,
    limit: pageSize
  });

  const enriched = rows.map((row) => {
    const plain = mapCargoOutput(row.get({ plain: true }));
    plain.skills_count = plain.skills?.length || 0;
    delete plain.skills;
    return plain;
  });

  return {
    items: enriched,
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

function validarSkillPayload(payload) {
  const errors = {};
  if (!payload.skill || !payload.skill.trim()) {
    errors.skill = 'Nome da competência é obrigatório.';
  }
  if (payload.peso === undefined || payload.peso === null || payload.peso === '') {
    errors.peso = 'Peso é obrigatório.';
  } else {
    const peso = Number(payload.peso);
    if (Number.isNaN(peso) || peso < 0 || peso > 100) {
      errors.peso = 'Peso deve estar entre 0 e 100.';
    } else {
      payload.peso = peso;
    }
  }

  if (payload.nivel_requerido !== undefined && payload.nivel_requerido !== null && payload.nivel_requerido !== '') {
    const nivel = Number(payload.nivel_requerido);
    if (!Number.isNaN(nivel)) {
      if (nivel < 1 || nivel > 5) {
        errors.nivel_requerido = 'Nível requerido deve estar entre 1 e 5.';
      } else {
        payload.nivel_requerido = String(nivel);
      }
    } else if (typeof payload.nivel_requerido === 'string') {
      payload.nivel_requerido = payload.nivel_requerido.trim();
    }
  } else {
    payload.nivel_requerido = null;
  }

  if (payload.obrigatorio === undefined || payload.obrigatorio === null) {
    payload.obrigatorio = false;
  } else if (typeof payload.obrigatorio !== 'boolean') {
    payload.obrigatorio = normalizeBoolean(payload.obrigatorio);
  }

  if (payload.observacao) {
    payload.observacao = payload.observacao.trim() || null;
  } else {
    payload.observacao = null;
  }

  if (Object.keys(errors).length) {
    const error = new Error('Falha na validação dos dados da competência.');
    error.status = 400;
    error.errors = errors;
    throw error;
  }

  payload.skill = payload.skill.trim();
  return payload;
}

async function listarSkills(cargoId) {
  const cargo = await Cargos.findByPk(cargoId);
  if (!cargo) {
    const error = new Error('Cargo não encontrado.');
    error.status = 404;
    throw error;
  }

  const skills = await CargoSkills.findAll({
    where: { cargo_id: cargoId },
    order: [['peso', 'DESC'], ['skill', 'ASC']]
  });

  return {
    items: skills.map((skill) => skill.get({ plain: true })),
    total: skills.length
  };
}

async function adicionarSkill(cargoId, payload) {
  return db.transaction(async (transaction) => {
    const cargo = await Cargos.findByPk(cargoId, { transaction });
    if (!cargo) {
      const error = new Error('Cargo não encontrado.');
      error.status = 404;
      throw error;
    }

    const dados = validarSkillPayload({ ...payload });

    const existente = await CargoSkills.findOne({
      where: {
        cargo_id: cargoId,
        skill: dados.skill
      },
      transaction
    });

    if (existente) {
      const error = new Error('Esta competência já está cadastrada para o cargo.');
      error.status = 409;
      throw error;
    }

    const skill = await CargoSkills.create({
      cargo_id: cargoId,
      ...dados
    }, { transaction });

    return skill.get({ plain: true });
  });
}

async function atualizarSkill(cargoId, skillId, payload) {
  return db.transaction(async (transaction) => {
    const skill = await CargoSkills.findOne({
      where: {
        id_cargo_skill: skillId,
        cargo_id: cargoId
      },
      transaction
    });

    if (!skill) {
      const error = new Error('Competência não encontrada para o cargo informado.');
      error.status = 404;
      throw error;
    }

    const dados = validarSkillPayload({ ...payload });

    const duplicada = await CargoSkills.findOne({
      where: {
        cargo_id: cargoId,
        skill: dados.skill,
        id_cargo_skill: { [Op.ne]: skillId }
      },
      transaction
    });

    if (duplicada) {
      const error = new Error('Já existe outra competência com este nome para o cargo.');
      error.status = 409;
      throw error;
    }

    await skill.update(dados, { transaction });
    return skill.get({ plain: true });
  });
}

async function removerSkill(cargoId, skillId) {
  return db.transaction(async (transaction) => {
    const skill = await CargoSkills.findOne({
      where: {
        id_cargo_skill: skillId,
        cargo_id: cargoId
      },
      transaction
    });

    if (!skill) {
      const error = new Error('Competência não encontrada para o cargo informado.');
      error.status = 404;
      throw error;
    }

    await skill.destroy({ transaction });
    return { message: 'Competência removida com sucesso.' };
  });
}

module.exports = {
  criarCargo,
  listarCargos,
  getCargoById,
  atualizarCargo,
  removerCargo,
  excluirCargo,
  restaurarCargo,
  listarSkills,
  adicionarSkill,
  atualizarSkill,
  removerSkill
};
