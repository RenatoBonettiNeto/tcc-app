const { Op } = require('sequelize');
const {
  Departamentos,
  Funcionarios,
  Cargos,
  db
} = require('../config/database');

const STATUS_VALUES = ['Ativo', 'Inativo'];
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

async function validarGestor(gestorId, transaction) {
  if (gestorId === undefined || gestorId === null || gestorId === '') return null;
  const id = Number(gestorId);
  if (Number.isNaN(id)) {
    const error = new Error('Gestor informado é inválido.');
    error.status = 400;
    throw error;
  }
  const gestor = await Funcionarios.findByPk(id, { transaction });
  if (!gestor || gestor.status !== 'Ativo') {
    const error = new Error('Gestor informado é inválido ou não está ativo.');
    error.status = 400;
    throw error;
  }
  return gestor;
}

async function validarParent(parentId, transaction, currentId = null) {
  if (parentId === undefined || parentId === null || parentId === '') return null;
  const id = Number(parentId);
  if (Number.isNaN(id)) {
    const error = new Error('Departamento pai informado é inválido.');
    error.status = 400;
    throw error;
  }
  const parent = await Departamentos.findByPk(id, { transaction });
  if (!parent) {
    const error = new Error('Departamento pai não encontrado.');
    error.status = 400;
    throw error;
  }
  if (currentId && Number(id) === Number(currentId)) {
    const error = new Error('Departamento não pode ser pai de si mesmo.');
    error.status = 400;
    throw error;
  }
  if (currentId) {
    await garantirSemCiclo(id, currentId, transaction);
  }
  return parent;
}

async function garantirSemCiclo(parentId, currentId, transaction) {
  let cursor = parentId;
  while (cursor) {
    if (Number(cursor) === Number(currentId)) {
      const error = new Error('A hierarquia informada criaria um ciclo entre departamentos.');
      error.status = 400;
      throw error;
    }
    const parent = await Departamentos.findByPk(cursor, {
      attributes: ['parent_departamento_id'],
      transaction
    });
    if (!parent) break;
    cursor = parent.parent_departamento_id;
  }
}

function sanitizePayload(payload) {
  const sanitized = { ...payload };
  if (sanitized.nome) sanitized.nome = sanitized.nome.trim();
  if (sanitized.sigla) sanitized.sigla = sanitized.sigla.trim();
  if (sanitized.descricao) sanitized.descricao = sanitized.descricao.trim();
  if (sanitized.email_setorial) sanitized.email_setorial = sanitized.email_setorial.trim().toLowerCase();
  if (sanitized.localizacao) sanitized.localizacao = sanitized.localizacao.trim();
  if (sanitized.missao) sanitized.missao = sanitized.missao.trim();
  if (sanitized.objetivos) sanitized.objetivos = sanitized.objetivos.trim();
  if (!sanitized.sigla) sanitized.sigla = null;
  if (!sanitized.descricao) sanitized.descricao = null;
  if (!sanitized.email_setorial) sanitized.email_setorial = null;
  if (!sanitized.localizacao) sanitized.localizacao = null;
  if (!sanitized.missao) sanitized.missao = null;
  if (!sanitized.objetivos) sanitized.objetivos = null;
  if (sanitized.gestor_id !== undefined) {
    sanitized.gestor_id = sanitized.gestor_id ? Number(sanitized.gestor_id) : null;
  }
  if (sanitized.parent_departamento_id !== undefined) {
    sanitized.parent_departamento_id = sanitized.parent_departamento_id ? Number(sanitized.parent_departamento_id) : null;
  }
  return sanitized;
}

async function garantirDepartamentoElegivelParaInativacao(id, transaction) {
  const [funcionariosCount, cargosCount] = await Promise.all([
    Funcionarios.count({
      where: { departamento_id: id },
      transaction
    }),
    Cargos.count({
      where: { departamento_id: id },
      transaction
    })
  ]);

  if (funcionariosCount > 0) {
    const error = new Error('Não é possível inativar ou excluir um departamento que possui funcionários vinculados.');
    error.status = 400;
    throw error;
  }

  if (cargosCount > 0) {
    const error = new Error('Não é possível inativar ou excluir um departamento que possui cargos vinculados.');
    error.status = 400;
    throw error;
  }
}

async function getDepartamentoDetalhado(id, transaction = null, { includeDeleted = false } = {}) {
  const departamento = await Departamentos.findByPk(id, {
    transaction,
    paranoid: !includeDeleted,
    include: [
      { model: Departamentos, as: 'departamentoPai', attributes: ['id_departamento', 'nome', 'sigla'] },
      { model: Funcionarios, as: 'gestor', attributes: ['id_funcionario', 'nome_completo', 'status'] }
    ]
  });

  if (!departamento) return null;

  const plain = departamento.get({ plain: true });
  const [funcionariosCount, funcionariosPreview] = await Promise.all([
    Funcionarios.count({
      where: { departamento_id: id },
      transaction
    }),
    Funcionarios.findAll({
      where: { departamento_id: id },
      order: [['nome_completo', 'ASC']],
      attributes: ['id_funcionario', 'nome_completo', 'status'],
      limit: 5,
      transaction
    })
  ]);

  return {
    ...plain,
    funcionarios_count: funcionariosCount,
    funcionarios_preview: funcionariosPreview
  };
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

function aplicarBusca(where, q) {
  if (!q) return;
  const termo = `%${q.trim()}%`;
  where[Op.or] = [
    { nome: { [LIKE_OPERATOR]: termo } },
    { sigla: { [LIKE_OPERATOR]: termo } }
  ];
}

function construirArvore(departamentos) {
  const map = new Map();
  const roots = [];

  departamentos.forEach((dept) => {
    const plain = { ...dept, children: [] };
    map.set(plain.id_departamento, plain);
  });

  departamentos.forEach((dept) => {
    const node = map.get(dept.id_departamento);
    if (!node) return;
    if (dept.parent_departamento_id && map.has(dept.parent_departamento_id)) {
      map.get(dept.parent_departamento_id).children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

async function criarDepartamento(payload, userContext) {
  return db.transaction(async (transaction) => {
    const errors = {};

    if (!payload.nome || !payload.nome.trim()) {
      errors.nome = 'Nome é obrigatório.';
    }

    if (payload.status && !STATUS_VALUES.includes(payload.status)) {
      errors.status = 'Status inválido. Valores permitidos: Ativo ou Inativo.';
    }

    if (Object.keys(errors).length) {
      const error = new Error('Falha na validação dos dados do departamento.');
      error.status = 400;
      error.errors = errors;
      throw error;
    }

    await validarGestor(payload.gestor_id, transaction);
    await validarParent(payload.parent_departamento_id, transaction);

    const sanitized = sanitizePayload(payload);

    const departamento = await Departamentos.create({
      ...sanitized,
      status: sanitized.status || 'Ativo',
      created_by_user_id: userContext?.id || null
    }, { transaction });

    return getDepartamentoDetalhado(departamento.id_departamento, transaction);
  });
}

async function listarDepartamentos(params = {}) {
  const page = parsePositiveInt(params.page, 1);
  const pageSize = parsePositiveInt(params.perPage || params.per_page, 10);
  const offset = (page - 1) * pageSize;
  const includeDeleted = normalizeBoolean(params.includeDeleted);
  const tree = normalizeBoolean(params.tree);

  const where = {};

  if (params.status) {
    if (!STATUS_VALUES.includes(params.status)) {
      const error = new Error('Status inválido. Valores permitidos: Ativo ou Inativo.');
      error.status = 400;
      throw error;
    }
    where.status = params.status;
  }

  aplicarBusca(where, params.q);

  const queryOptions = {
    where,
    order: [['nome', 'ASC']],
    paranoid: !includeDeleted,
    include: [
      { model: Departamentos, as: 'departamentoPai', attributes: ['id_departamento', 'nome', 'sigla'] },
      { model: Funcionarios, as: 'gestor', attributes: ['id_funcionario', 'nome_completo', 'status'] }
    ]
  };

  if (tree) {
    const departamentos = await Departamentos.findAll(queryOptions);
    const plain = departamentos.map((dept) => dept.get({ plain: true }));
    return {
      items: construirArvore(plain),
      total: plain.length,
      page: 1,
      pageSize: plain.length || 1
    };
  }

  const { rows, count } = await Departamentos.findAndCountAll({
    ...queryOptions,
    offset,
    limit: pageSize
  });

  return buildListResponse({ rows, count }, page, pageSize);
}

async function atualizarDepartamento(id, payload) {
  return db.transaction(async (transaction) => {
    const departamento = await Departamentos.findByPk(id, { transaction });
    if (!departamento) {
      const error = new Error('Departamento não encontrado.');
      error.status = 404;
      throw error;
    }

    const updates = sanitizePayload(payload);

    if (updates.status && !STATUS_VALUES.includes(updates.status)) {
      const error = new Error('Status inválido. Valores permitidos: Ativo ou Inativo.');
      error.status = 400;
      throw error;
    }

    await validarGestor(updates.gestor_id, transaction);
    await validarParent(updates.parent_departamento_id, transaction, id);

    if (updates.status === 'Inativo' && departamento.status !== 'Inativo') {
      await garantirDepartamentoElegivelParaInativacao(id, transaction);
    }

    await departamento.update({
      ...updates
    }, { transaction });

    return getDepartamentoDetalhado(id, transaction);
  });
}

async function removerDepartamento(id) {
  return db.transaction(async (transaction) => {
    const departamento = await Departamentos.findByPk(id, { transaction });
    if (!departamento) {
      const error = new Error('Departamento não encontrado.');
      error.status = 404;
      throw error;
    }
    if (departamento.status === 'Inativo') {
      return { message: 'Departamento já está inativo.' };
    }

    await garantirDepartamentoElegivelParaInativacao(id, transaction);

    await departamento.update({ status: 'Inativo' }, { transaction });
    return { message: 'Departamento inativado com sucesso.' };
  });
}

async function excluirDepartamento(id) {
  return db.transaction(async (transaction) => {
    const departamento = await Departamentos.findByPk(id, { transaction });
    if (!departamento) {
      const error = new Error('Departamento não encontrado.');
      error.status = 404;
      throw error;
    }

    await garantirDepartamentoElegivelParaInativacao(id, transaction);

    await departamento.destroy({ force: true, transaction });
    return { message: 'Departamento excluído com sucesso.' };
  });
}

async function restaurarDepartamento(id) {
  return db.transaction(async (transaction) => {
    const departamento = await Departamentos.findByPk(id, { transaction, paranoid: false });
    if (!departamento) {
      const error = new Error('Departamento não encontrado.');
      error.status = 404;
      throw error;
    }

    if (departamento.deleted_at) {
      await departamento.restore({ transaction });
    }

    if (departamento.status !== 'Ativo') {
      await departamento.update({ status: 'Ativo' }, { transaction });
    }

    return getDepartamentoDetalhado(id, transaction, { includeDeleted: false });
  });
}

module.exports = {
  criarDepartamento,
  listarDepartamentos,
  getDepartamentoDetalhado,
  atualizarDepartamento,
  removerDepartamento,
  excluirDepartamento,
  restaurarDepartamento
};
