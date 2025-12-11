const { Op } = require('sequelize');
const {
  Funcionarios,
  Departamentos,
  Cargos,
  Usuarios,
  Arquivos,
  db
} = require('../config/database');
const { sanitizeCPF, isValidCPF, isValidEmail, sanitizeSkillsCollection } = require('../utils/validators');
const skillService = require('./skillService');

const STATUS_VALUES = ['Ativo', 'Afastado', 'Desativado'];
const MODELO_TRABALHO_VALUES = ['Presencial', 'Hibrido', 'Remoto'];
const MATRICULA_PREFIXO = 'FUNC';
const MATRICULA_DIGITOS = 6;
const LIKE_OPERATOR = (typeof db.getDialect === 'function' && db.getDialect() === 'postgres') ? Op.iLike : Op.like;
const MAX_TEXT_LENGTH = 2000;
const MAX_SHORT_TEXT_LENGTH = 120;

const AREAS_INTERESSE_FIELDS = [
  'interesses_departamentos',
  'interesses_departamentos_observacao',
  'interesse_desenvolvimento'
];

function hasOwnProperty(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj || {}, key);
}

function sanitizeOptionalText(value, maxLength = MAX_TEXT_LENGTH) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, maxLength);
}

function sanitizeShortText(value, maxLength = MAX_SHORT_TEXT_LENGTH) {
  return sanitizeOptionalText(value, maxLength);
}

function sanitizeDepartamentoPreferencias(value) {
  if (value === undefined || value === null) return [];
  const baseArray = Array.isArray(value) ? value : [value];
  const ids = baseArray
    .map((item) => Number.parseInt(item, 10))
    .filter((id) => Number.isInteger(id) && id > 0);
  return Array.from(new Set(ids));
}

function extractFormularioCampos(payload = {}, { includeDefaults = false } = {}) {
  const campos = {};

  const handleField = (key, sanitizer, defaultValue) => {
    if (hasOwnProperty(payload, key)) {
      campos[key] = sanitizer(payload[key]);
    } else if (includeDefaults) {
      campos[key] = typeof defaultValue === 'function' ? defaultValue() : defaultValue;
    }
  };

  handleField('interesses_departamentos', sanitizeDepartamentoPreferencias, []);
  handleField('interesses_departamentos_observacao', (val) => sanitizeOptionalText(val, 1000), null);
  handleField('interesse_desenvolvimento', (val) => sanitizeOptionalText(val, 1200), null);
  handleField('interesse_mudanca_departamento', (val) => sanitizeShortText(val, 60), null);
  handleField('motivacao_trabalho', (val) => sanitizeOptionalText(val, 1200), null);
  handleField('melhoria_empresa', (val) => sanitizeOptionalText(val, 1200), null);
  handleField('satisfacao_crescimento', (val) => sanitizeShortText(val, 60), null);
  handleField('sugestao_melhoria_setor', (val) => sanitizeOptionalText(val, 1200), null);
  handleField('sugestao_projeto', (val) => sanitizeOptionalText(val, 1200), null);

  if (hasOwnProperty(payload, 'formulario_engajamento_preenchido')) {
    campos.formulario_engajamento_preenchido = Boolean(payload.formulario_engajamento_preenchido);
  } else if (includeDefaults) {
    campos.formulario_engajamento_preenchido = false;
  }

  return campos;
}

async function buildAreasInteresseDescricao(campos = {}, transaction) {
  const partes = [];
  const ids = Array.isArray(campos.interesses_departamentos) ? campos.interesses_departamentos : [];
  if (ids.length) {
    const departamentos = await Departamentos.findAll({
      where: { id_departamento: { [Op.in]: ids } },
      attributes: ['id_departamento', 'nome'],
      transaction
    });
    const nomePorId = new Map();
    departamentos.forEach((dept) => {
      nomePorId.set(Number(dept.id_departamento), dept.nome || null);
    });
    const nomesOrdenados = ids
      .map((id) => nomePorId.get(Number(id)))
      .filter((nome) => typeof nome === 'string' && nome.trim());
    if (nomesOrdenados.length) {
      partes.push(`Departamentos de interesse: ${nomesOrdenados.join(', ')}`);
    }
  }

  if (campos.interesses_departamentos_observacao) {
    partes.push(campos.interesses_departamentos_observacao);
  }

  if (campos.interesse_desenvolvimento) {
    partes.push(`Áreas de desenvolvimento desejadas: ${campos.interesse_desenvolvimento}`);
  }

  return partes.length ? partes.join('\n\n') : null;
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

async function gerarMatricula(transaction) {
  const ultimo = await Funcionarios.findOne({
    attributes: ['matricula'],
    order: [['created_at', 'DESC']],
    paranoid: false,
    transaction
  });

  let proximoNumero = 1;

  if (ultimo?.matricula) {
    const [, numeroStr] = ultimo.matricula.split('-');
    const numero = Number(numeroStr);
    if (!Number.isNaN(numero)) {
      proximoNumero = numero + 1;
    }
  }

  const sequencial = String(proximoNumero).padStart(MATRICULA_DIGITOS, '0');
  return `${MATRICULA_PREFIXO}-${sequencial}`;
}

async function validarDepartamento(departamentoId, transaction) {
  const departamento = await Departamentos.findByPk(departamentoId, { transaction });
  if (!departamento || departamento.status !== 'Ativo') {
    const error = new Error('Departamento inválido ou inativo.');
    error.status = 400;
    throw error;
  }
  return departamento;
}

async function validarCargo(cargoId, transaction) {
  const cargo = await Cargos.findByPk(cargoId, { transaction });
  if (!cargo || cargo.status !== 'Ativo') {
    const error = new Error('Cargo inválido ou inativo.');
    error.status = 400;
    throw error;
  }
  return cargo;
}

async function validarGestor(gestorId, transaction) {
  if (!gestorId) return null;
  const gestor = await Funcionarios.findByPk(gestorId, { transaction });
  if (!gestor || gestor.status !== 'Ativo') {
    const error = new Error('Gestor informado é inválido ou não está ativo.');
    error.status = 400;
    throw error;
  }
  return gestor;
}

async function validarUsuario(userId, transaction, funcionarioAtualId = null) {
  if (!userId) return null;
  const usuario = await Usuarios.findByPk(userId, { transaction });
  if (!usuario) {
    const error = new Error('Usuário informado não foi encontrado.');
    error.status = 400;
    throw error;
  }
  const jaVinculado = await Funcionarios.findOne({
    where: {
      user_id: userId,
      ...(funcionarioAtualId ? { id_funcionario: { [Op.ne]: funcionarioAtualId } } : {})
    },
    transaction,
    paranoid: false
  });
  if (jaVinculado) {
    const error = new Error('Usuário já vinculado a outro funcionário.');
    error.status = 400;
    throw error;
  }
  return usuario;
}

function validarStatus(status) {
  if (!STATUS_VALUES.includes(status)) {
    const error = new Error('Status inválido. Valores permitidos: Ativo, Afastado ou Desativado.');
    error.status = 400;
    throw error;
  }
}

function validarModeloTrabalho(valor) {
  if (!valor) return;
  if (!MODELO_TRABALHO_VALUES.includes(valor)) {
    const error = new Error('Modelo de trabalho inválido. Valores permitidos: Presencial, Hibrido ou Remoto.');
    error.status = 400;
    throw error;
  }
}

async function criarFuncionario(payload, userContext) {
  return db.transaction(async (transaction) => {
    const errors = {};

    if (!payload.nome_completo?.trim()) errors.nome_completo = 'Nome completo é obrigatório.';
    if (!payload.cpf) errors.cpf = 'CPF é obrigatório.';
    if (!payload.email_corporativo) errors.email_corporativo = 'E-mail corporativo é obrigatório.';
    if (!payload.departamento_id) errors.departamento_id = 'Departamento é obrigatório.';
    if (!payload.cargo_id) errors.cargo_id = 'Cargo é obrigatório.';
    if (!payload.data_admissao) errors.data_admissao = 'Data de admissão é obrigatória.';
    if (!payload.status) errors.status = 'Status é obrigatório.';

    if (Object.keys(errors).length) {
      const error = new Error('Falha na validação dos dados do funcionário.');
      error.status = 400;
      error.errors = errors;
      throw error;
    }

    const cpfSanitizado = sanitizeCPF(payload.cpf);
    if (!isValidCPF(cpfSanitizado)) {
      const error = new Error('CPF inválido.');
      error.status = 400;
      throw error;
    }

    if (!isValidEmail(payload.email_corporativo)) {
      const error = new Error('E-mail corporativo inválido.');
      error.status = 400;
      throw error;
    }

    if (payload.email_pessoal && !isValidEmail(payload.email_pessoal)) {
      const error = new Error('E-mail pessoal inválido.');
      error.status = 400;
      throw error;
    }

    validarStatus(payload.status);
    validarModeloTrabalho(payload.modelo_trabalho);

    await validarDepartamento(payload.departamento_id, transaction);
    await validarCargo(payload.cargo_id, transaction);
    await validarGestor(payload.gestor_id, transaction);
    await validarUsuario(payload.user_id, transaction);

    const cpfDuplicado = await Funcionarios.findOne({
      where: { cpf: cpfSanitizado },
      transaction,
      paranoid: false
    });
    if (cpfDuplicado) {
      const error = new Error('CPF já cadastrado para outro funcionário.');
      error.status = 409;
      throw error;
    }

    const emailDuplicado = await Funcionarios.findOne({
      where: { email_corporativo: payload.email_corporativo.trim().toLowerCase() },
      transaction,
      paranoid: false
    });
    if (emailDuplicado) {
      const error = new Error('E-mail corporativo já cadastrado para outro funcionário.');
      error.status = 409;
      throw error;
    }

    const matricula = await gerarMatricula(transaction);
    const rawSkills = sanitizeSkillsCollection(payload.skills_principais);
    const skills = await skillService.ensureSkillsCatalog(
      rawSkills.map((skill) => ({
        ...skill,
        status: skill.status || 'aprovada'
      }))
    );
    const formularioCampos = extractFormularioCampos(payload, { includeDefaults: true });

    const historico_mobilidade = [{
      departamento_id: payload.departamento_id,
      cargo_id: payload.cargo_id,
      data_inicio: payload.data_admissao,
      origem: 'admissao'
    }];

    const novoFuncionario = await Funcionarios.create({
      matricula,
      nome_completo: payload.nome_completo.trim(),
      cpf: cpfSanitizado,
      email_corporativo: payload.email_corporativo.trim().toLowerCase(),
      email_pessoal: payload.email_pessoal?.trim().toLowerCase() || null,
      telefone: payload.telefone || null,
      genero: payload.genero || null,
      data_nascimento: payload.data_nascimento || null,
      departamento_id: payload.departamento_id,
      cargo_id: payload.cargo_id,
      data_admissao: payload.data_admissao,
      status: payload.status,
      gestor_id: payload.gestor_id || null,
      modelo_trabalho: payload.modelo_trabalho || null,
      jornada: payload.jornada || null,
      nivel_carreira: payload.nivel_carreira || null,
      skills_principais: skills,
      ...formularioCampos,
      areas_interesse: payload.areas_interesse || null,
      pretensao_movimentacao: payload.pretensao_movimentacao || null,
      cidade: payload.cidade || null,
      uf: payload.uf || null,
      pais: payload.pais || null,
      observacoes: payload.observacoes || null,
      historico_mobilidade,
      user_id: payload.user_id || null
    }, { transaction });

    return getFuncionarioById(novoFuncionario.id_funcionario, transaction);
  });
}

async function getFuncionarioById(id, transaction = null, options = {}) {
  return Funcionarios.findByPk(id, {
    transaction,
    include: [
      { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome'] },
      { model: Cargos, as: 'cargo', attributes: ['id_cargo', 'nome'] },
      { model: Funcionarios, as: 'gestor', attributes: ['id_funcionario', 'nome_completo', 'matricula'] },
      { model: Usuarios, as: 'usuario', attributes: ['id_usuario', 'nome', 'email'] }
    ],
    ...options
  });
}

async function listarFuncionarios({
  page = 1,
  perPage = 10,
  q,
  status,
  departamento_id,
  cargo_id,
  modelo_trabalho
}) {
  const limit = Math.min(Number(perPage) || 10, 50);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

  const where = {};

  if (q?.trim()) {
    const termo = q.trim();
    const cpfBusca = sanitizeCPF(termo);
    const orClausulas = [
      { nome_completo: { [LIKE_OPERATOR]: `%${termo}%` } },
      { email_corporativo: { [LIKE_OPERATOR]: `%${termo.toLowerCase()}%` } }
    ];

    if (cpfBusca.length >= 4) {
      orClausulas.push({ cpf: { [LIKE_OPERATOR]: `%${cpfBusca}%` } });
    }

    where[Op.or] = orClausulas;
  }

  if (status) {
    const listaStatus = Array.isArray(status) ? status : String(status).split(',').map((s) => s.trim());
    where.status = { [Op.in]: listaStatus.filter((s) => STATUS_VALUES.includes(s)) };
  }

  if (departamento_id) where.departamento_id = departamento_id;
  if (cargo_id) where.cargo_id = cargo_id;
  if (modelo_trabalho) {
    const valor = Array.isArray(modelo_trabalho) ? modelo_trabalho : [modelo_trabalho];
    where.modelo_trabalho = { [Op.in]: valor.filter((m) => MODELO_TRABALHO_VALUES.includes(m)) };
  }

  const rows = await Funcionarios.findAll({
    where,
    limit,
    offset,
    order: [['created_at', 'DESC']],
    include: [
      { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome'] },
      { model: Cargos, as: 'cargo', attributes: ['id_cargo', 'nome'] },
      { model: Usuarios, as: 'usuario', attributes: ['id_usuario', 'nome', 'email'] }
    ]
  });

  const count = await Funcionarios.count({ where });

  const plainRows = rows.map((row) => row.get({ plain: true }));
  const userIds = plainRows.map((row) => row.user_id).filter(Boolean);

  const docsByUser = new Map();
  if (userIds.length) {
    const documentos = await Arquivos.findAll({
      where: { id_usuario: { [Op.in]: userIds } },
      attributes: ['id_usuario', 'status', 'skills'],
      raw: true
    });
    documentos.forEach((doc) => {
      const key = Number(doc.id_usuario);
      if (!docsByUser.has(key)) {
        docsByUser.set(key, { pendingDocs: false, pendingSkills: false });
      }
      const entry = docsByUser.get(key);
      if (doc.status !== 'aprovado') {
        entry.pendingDocs = true;
      }
      if (Array.isArray(doc.skills)) {
        const hasPendingSkill = doc.skills.some((skill) => (skill?.status || 'pendente') === 'pendente');
        if (hasPendingSkill) {
          entry.pendingSkills = true;
        }
      }
    });
  }

  const data = plainRows.map((row) => {
    const pendencias = [];
    const docInfo = row.user_id ? docsByUser.get(Number(row.user_id)) : null;
    const pendingDocs = Boolean(docInfo?.pendingDocs);
    const pendingSkills = Boolean(docInfo?.pendingSkills);
    const missingUser = !row.user_id;

    if (missingUser) pendencias.push('Funcionário sem usuário vinculado.');
    if (pendingDocs) pendencias.push('Há documentos pendentes de aprovação.');
    if (pendingSkills) pendencias.push('Há skills de documentos pendentes de aprovação.');

    return {
      ...row,
      pendencias: {
        hasPendencias: missingUser || pendingDocs || pendingSkills,
        missingUser,
        pendingDocs,
        pendingSkills,
        mensagens: pendencias
      }
    };
  });

  return {
    data,
    meta: {
      total: count,
      page: Math.floor(offset / limit) + 1,
      per_page: limit,
      total_pages: Math.ceil(count / limit)
    }
  };
}

async function atualizarFuncionario(id, payload) {
  return db.transaction(async (transaction) => {
    const funcionario = await Funcionarios.findByPk(id, { transaction });
    if (!funcionario) {
      const error = new Error('Funcionário não encontrado.');
      error.status = 404;
      throw error;
    }

    if (payload.status) validarStatus(payload.status);
    if (payload.modelo_trabalho) validarModeloTrabalho(payload.modelo_trabalho);

    if (payload.departamento_id) {
      await validarDepartamento(payload.departamento_id, transaction);
    }
    if (payload.cargo_id) {
      await validarCargo(payload.cargo_id, transaction);
    }
    if (payload.gestor_id !== undefined) {
      await validarGestor(payload.gestor_id, transaction);
    }
    if (payload.user_id !== undefined) {
      await validarUsuario(payload.user_id, transaction, funcionario.id_funcionario);
    }

    if (payload.cpf) {
      const cpfSanitizado = sanitizeCPF(payload.cpf);
      if (!isValidCPF(cpfSanitizado)) {
        const error = new Error('CPF inválido.');
        error.status = 400;
        throw error;
      }
      const cpfDuplicado = await Funcionarios.findOne({
        where: {
          cpf: cpfSanitizado,
          id_funcionario: { [Op.ne]: id }
        },
        transaction,
        paranoid: false
      });
      if (cpfDuplicado) {
        const error = new Error('CPF já cadastrado para outro funcionário.');
        error.status = 409;
        throw error;
      }
      payload.cpf = cpfSanitizado;
    }

    if (payload.email_corporativo) {
      if (!isValidEmail(payload.email_corporativo)) {
        const error = new Error('E-mail corporativo inválido.');
        error.status = 400;
        throw error;
      }
      const emailDuplicado = await Funcionarios.findOne({
        where: {
          email_corporativo: payload.email_corporativo.trim().toLowerCase(),
          id_funcionario: { [Op.ne]: id }
        },
        transaction,
        paranoid: false
      });
      if (emailDuplicado) {
        const error = new Error('E-mail corporativo já cadastrado para outro funcionário.');
        error.status = 409;
        throw error;
      }
      payload.email_corporativo = payload.email_corporativo.trim().toLowerCase();
    }

    if (payload.email_pessoal) {
      if (!isValidEmail(payload.email_pessoal)) {
        const error = new Error('E-mail pessoal inválido.');
        error.status = 400;
        throw error;
      }
      payload.email_pessoal = payload.email_pessoal.trim().toLowerCase();
    }

    if (payload.skills_principais !== undefined) {
      const rawSkills = sanitizeSkillsCollection(payload.skills_principais);
      payload.skills_principais = await skillService.ensureSkillsCatalog(
        rawSkills.map((skill) => ({
          ...skill,
          status: skill.status || 'aprovada'
        }))
      );
    }

    const historicoAtual = Array.isArray(funcionario.historico_mobilidade) ? [...funcionario.historico_mobilidade] : [];
    if (!historicoAtual.length) {
      historicoAtual.push({
        departamento_id: funcionario.departamento_id,
        cargo_id: funcionario.cargo_id,
        data_inicio: funcionario.data_admissao,
        origem: 'admissao'
      });
    }

    const departamentoAlterado = payload.departamento_id && Number(payload.departamento_id) !== Number(funcionario.departamento_id);
    const cargoAlterado = payload.cargo_id && Number(payload.cargo_id) !== Number(funcionario.cargo_id);
    if (departamentoAlterado || cargoAlterado) {
      historicoAtual.push({
        departamento_id: payload.departamento_id || funcionario.departamento_id,
        cargo_id: payload.cargo_id || funcionario.cargo_id,
        data_inicio: new Date().toISOString(),
        origem: 'movimentacao'
      });
      payload.historico_mobilidade = historicoAtual;
    }

    if (hasOwnProperty(payload, 'areas_interesse')) {
      delete payload.areas_interesse;
    }

    if (hasOwnProperty(payload, 'pretensao_movimentacao')) {
      delete payload.pretensao_movimentacao;
    }

    const formularioCampos = extractFormularioCampos(payload);

    await funcionario.update({
      ...payload,
      ...formularioCampos,
      nome_completo: payload.nome_completo !== undefined ? payload.nome_completo.trim() : funcionario.nome_completo
    }, { transaction });

    return getFuncionarioById(id, transaction);
  });
}

async function removerFuncionario(id) {
  return db.transaction(async (transaction) => {
    const funcionario = await Funcionarios.findByPk(id, { transaction });
    if (!funcionario) {
      const error = new Error('Funcionário não encontrado.');
      error.status = 404;
      throw error;
    }
    await funcionario.destroy({ transaction });
    return { message: 'Funcionário arquivado com sucesso.' };
  });
}

async function restaurarFuncionario(id) {
  return db.transaction(async (transaction) => {
    const funcionario = await Funcionarios.findByPk(id, { transaction, paranoid: false });
    if (!funcionario) {
      const error = new Error('Funcionário não encontrado.');
      error.status = 404;
      throw error;
    }
    if (!funcionario.deleted_at) {
      return getFuncionarioById(id, transaction);
    }
    await funcionario.restore({ transaction });
    return getFuncionarioById(id, transaction);
  });
}

async function listarOpcoes() {
  const [departamentos, cargos] = await Promise.all([
    Departamentos.findAll({
      where: { status: 'Ativo' },
      order: [['nome', 'ASC']],
      attributes: ['id_departamento', 'nome']
    }),
    Cargos.findAll({
      where: { status: 'Ativo' },
      order: [['nome', 'ASC']],
      attributes: ['id_cargo', 'nome', 'departamento_id']
    })
  ]);

  return {
    departamentos,
    cargos
  };
}

async function listarUsuariosColaboradoresDisponiveis(params = {}) {
  const page = parsePositiveInt(params.page, 1);
  const pageSize = Math.min(parsePositiveInt(params.perPage || params.per_page, 10), 50);
  const offset = (page - 1) * pageSize;

  const baseWhere = {
    tipo: 'C'
  };

  if (params.incluirInativos !== 'true') {
    baseWhere.situacao = 'S';
  }

  const usuariosWhere = { ...baseWhere };

  if (params.q) {
    const searchTerm = `%${params.q.trim()}%`;
    usuariosWhere[Op.or] = [
      { nome: { [LIKE_OPERATOR]: searchTerm } },
      { nomecompleto: { [LIKE_OPERATOR]: searchTerm } },
      { email: { [LIKE_OPERATOR]: searchTerm } }
    ];
  }

  usuariosWhere['$funcionario.id_funcionario$'] = { [Op.is]: null };

  const usuariosQuery = await Usuarios.findAndCountAll({
    where: usuariosWhere,
    include: [
      {
        model: Funcionarios,
        as: 'funcionario',
        attributes: ['id_funcionario'],
        required: false
      }
    ],
    order: [['nome', 'ASC']],
    distinct: true,
    offset,
    limit: pageSize
  });

  const funcionariosWhere = {
    user_id: null
  };

  if (params.q) {
    const searchTerm = `%${params.q.trim()}%`;
    funcionariosWhere[Op.or] = [
      { nome_completo: { [LIKE_OPERATOR]: searchTerm } },
      { matricula: { [LIKE_OPERATOR]: searchTerm } }
    ];
  }

  const funcionariosQuery = await Funcionarios.findAndCountAll({
    where: funcionariosWhere,
    order: [['nome_completo', 'ASC']],
    offset,
    limit: pageSize
  });

  return {
    usuarios: {
      items: usuariosQuery.rows.map((row) => row.get({ plain: true })),
      total: usuariosQuery.count,
      page,
      pageSize
    },
    funcionarios: {
      items: funcionariosQuery.rows.map((row) => row.get({ plain: true })),
      total: funcionariosQuery.count,
      page,
      pageSize
    }
  };
}

async function listarUsuariosColaboradoresVinculados(params = {}) {
  const page = parsePositiveInt(params.page, 1);
  const pageSize = Math.min(parsePositiveInt(params.perPage || params.per_page, 10), 50);
  const offset = (page - 1) * pageSize;

  const baseWhere = {
    tipo: 'C'
  };

  if (params.incluirInativos !== 'true') {
    baseWhere.situacao = 'S';
  }

  const where = { ...baseWhere };

  if (params.q) {
    const searchTerm = `%${params.q.trim()}%`;
    where[Op.or] = [
      { nome: { [LIKE_OPERATOR]: searchTerm } },
      { nomecompleto: { [LIKE_OPERATOR]: searchTerm } },
      { email: { [LIKE_OPERATOR]: searchTerm } },
      { '$funcionario.nome_completo$': { [LIKE_OPERATOR]: searchTerm } },
      { '$funcionario.matricula$': { [LIKE_OPERATOR]: searchTerm } }
    ];
  }

  where['$funcionario.id_funcionario$'] = { [Op.not]: null };

  const { rows, count } = await Usuarios.findAndCountAll({
    where,
    include: [
      {
        model: Funcionarios,
        as: 'funcionario',
        attributes: ['id_funcionario', 'nome_completo', 'matricula', 'status', 'deleted_at'],
        required: true,
        paranoid: false
      }
    ],
    order: [['nome', 'ASC']],
    distinct: true,
    offset,
    limit: pageSize
  });

  return {
    items: rows.map((row) => row.get({ plain: true })),
    total: count,
    page,
    pageSize
  };
}

async function atualizarFormularioEngajamentoPorUsuario(userId, payload = {}) {
  if (!userId) {
    const error = new Error('Usuário não informado.');
    error.status = 400;
    throw error;
  }

  return db.transaction(async (transaction) => {
    const funcionario = await Funcionarios.findOne({
      where: { user_id: userId },
      transaction
    });

    if (!funcionario) {
      const error = new Error('Funcionário não encontrado para este usuário.');
      error.status = 404;
      throw error;
    }

    const campos = extractFormularioCampos(payload);
    const atualizarAreasInteresse = AREAS_INTERESSE_FIELDS.some((field) => hasOwnProperty(payload, field));

    if (atualizarAreasInteresse) {
      campos.areas_interesse = await buildAreasInteresseDescricao(campos, transaction);
    }

    if (hasOwnProperty(payload, 'interesse_mudanca_departamento')) {
      campos.pretensao_movimentacao = campos.interesse_mudanca_departamento || null;
    }

    if (!Object.keys(campos).length) {
      const error = new Error('Nenhum dado informado para atualização.');
      error.status = 400;
      throw error;
    }

    await funcionario.update(campos, { transaction });
    return getFuncionarioById(funcionario.id_funcionario, transaction);
  });
}

module.exports = {
  criarFuncionario,
  listarFuncionarios,
  getFuncionarioById,
  atualizarFuncionario,
  removerFuncionario,
  restaurarFuncionario,
  listarOpcoes,
  listarUsuariosColaboradoresDisponiveis,
  listarUsuariosColaboradoresVinculados,
  atualizarFormularioEngajamentoPorUsuario
};
