const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
  Usuarios,
  Funcionarios,
  Departamentos,
  Cargos
} = require('../config/database');
const { Op } = require('sequelize');

const TIPOS_VALIDOS = new Set(['C', 'R']);

const FUNCIONARIO_ATTRIBUTES = [
  'id_funcionario',
  'matricula',
  'nome_completo',
  'status',
  'data_admissao',
  'modelo_trabalho',
  'email_corporativo',
  'telefone',
  'interesses_departamentos',
  'interesses_departamentos_observacao',
  'interesse_desenvolvimento',
  'interesse_mudanca_departamento',
  'motivacao_trabalho',
  'melhoria_empresa',
  'satisfacao_crescimento',
  'sugestao_melhoria_setor',
  'sugestao_projeto',
  'formulario_engajamento_preenchido'
];

const FUNCIONARIO_RELATIONS = [
  {
    model: Departamentos,
    as: 'departamento',
    attributes: ['id_departamento', 'nome']
  },
  {
    model: Cargos,
    as: 'cargo',
    attributes: ['id_cargo', 'nome']
  },
  {
    model: Funcionarios,
    as: 'gestor',
    attributes: ['id_funcionario', 'nome_completo', 'matricula']
  }
];

function normalizarTipo(tipo) {
  const valor = (tipo || '').toString().trim().toUpperCase();
  return TIPOS_VALIDOS.has(valor) ? valor : null;
}

function mapFuncionario(funcionario) {
  if (!funcionario) return null;
  const plain = typeof funcionario.get === 'function' ? funcionario.get({ plain: true }) : funcionario;
  if (!plain) return null;
  const detalhes = {
    id: plain.id_funcionario,
    matricula: plain.matricula || null,
    nomeCompleto: plain.nome_completo || null,
    status: plain.status || null,
    dataAdmissao: plain.data_admissao || null,
    modeloTrabalho: plain.modelo_trabalho || null,
    emailCorporativo: plain.email_corporativo || null,
    telefone: plain.telefone || null,
    interessesDepartamentos: Array.isArray(plain.interesses_departamentos) ? plain.interesses_departamentos : [],
    interessesDepartamentosObservacao: plain.interesses_departamentos_observacao || null,
    interesseDesenvolvimento: plain.interesse_desenvolvimento || null,
    interesseMudancaDepartamento: plain.interesse_mudanca_departamento || null,
    motivacaoTrabalho: plain.motivacao_trabalho || null,
    melhoriaEmpresa: plain.melhoria_empresa || null,
    satisfacaoCrescimento: plain.satisfacao_crescimento || null,
    sugestaoMelhoriaSetor: plain.sugestao_melhoria_setor || null,
    sugestaoProjeto: plain.sugestao_projeto || null,
    formularioEngajamentoPreenchido: Boolean(plain.formulario_engajamento_preenchido)
  };

  if (plain.departamento) {
    detalhes.departamento = {
      id: plain.departamento.id_departamento,
      nome: plain.departamento.nome || null
    };
  }

  if (plain.cargo) {
    detalhes.cargo = {
      id: plain.cargo.id_cargo,
      nome: plain.cargo.nome || null
    };
  }

  if (plain.gestor) {
    detalhes.gestor = {
      id: plain.gestor.id_funcionario,
      nomeCompleto: plain.gestor.nome_completo || null,
      matricula: plain.gestor.matricula || null
    };
  }

  return detalhes;
}

function buildFuncionarioInclude() {
  return [{
    model: Funcionarios,
    as: 'funcionario',
    attributes: FUNCIONARIO_ATTRIBUTES,
    include: FUNCIONARIO_RELATIONS,
    required: false
  }];
}

async function buscarFuncionarioVinculado(usuario, options = {}) {
  if (!usuario) return null;
  if (usuario.funcionario) return usuario.funcionario;
  if (usuario.tipo && usuario.tipo !== 'C') return null;
  const userId = usuario.id_usuario || usuario.id;
  if (!userId) return null;
  return Funcionarios.findOne({
    where: { user_id: userId },
    attributes: FUNCIONARIO_ATTRIBUTES,
    include: FUNCIONARIO_RELATIONS,
    ...options
  });
}

async function buildUsuarioPayload(usuario, options = {}) {
  const funcionario = await buscarFuncionarioVinculado(usuario, options);
  return {
    id: usuario.id_usuario,
    nome: usuario.nome,
    nomeCompleto: usuario.nomecompleto,
    email: usuario.email,
    telefone: usuario.telefone,
    curriculo_principal_id: usuario.curriculo_principal_id,
    tipo: usuario.tipo,
    funcionario: mapFuncionario(funcionario)
  };
}

module.exports = {
  async register({ nome, nomeCompleto, email, senha, tipo }) {
    const tipoNormalizado = normalizarTipo(tipo);
    if (!tipoNormalizado) {
      const err = new Error('Tipo de usuario invalido.');
      err.status = 400;
      throw err;
    }

    const existeUsuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nome },
          { email }
        ]
      }
    });

    if (existeUsuario) {
      const err = new Error('Nome de usuario ou e-mail ja cadastrado.');
      err.status = 409;
      throw err;
    }

    const hashSenhaUsuario = await bcrypt.hash(senha, 10);

    const usuario = await Usuarios.create({
      nome,
      nomecompleto: nomeCompleto || null,
      email,
      senha: hashSenhaUsuario,
      telefone: null,
      tipo: tipoNormalizado,
      situacao: 'S',
      criadoEm: new Date(),
      atualizadoEm: new Date()
    });

    return buildUsuarioPayload(usuario);
  },

  async login({ login, senha, tipo }) {
    const tipoNormalizado = normalizarTipo(tipo);
    if (!tipoNormalizado) {
      const err = new Error('Tipo de usuario invalido.');
      err.status = 400;
      throw err;
    }

    const includeFuncionario = tipoNormalizado === 'C'
      ? buildFuncionarioInclude()
      : [];

    const usuario = await Usuarios.findOne({
      where: {
        tipo: tipoNormalizado,
        [Op.or]: [
          { nome: login },
          { email: login }
        ]
      },
      include: includeFuncionario
    });

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 401;
      throw err;
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

    if (!senhaCorreta) {
      const err = new Error('Usuario ou senha invalidos.');
      err.status = 401;
      throw err;
    }

    if (tipoNormalizado === 'C' && !usuario.funcionario) {
      const err = new Error('Nao foi possivel realizar o login. Aguarde liberacao do recrutador.');
      err.status = 403;
      throw err;
    }

    const payload = await buildUsuarioPayload(usuario);
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

    return { usuario: payload, token };
  },

  async alterUser({ id_usuario, nome, nomeCompleto, email, senha, telefone }) {
    const usuario = await Usuarios.findByPk(id_usuario, {
      include: buildFuncionarioInclude()
    });

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    const condicoesOr = [];
    if (nome) condicoesOr.push({ nome });
    if (email) condicoesOr.push({ email });

    if (condicoesOr.length > 0) {
      const existeUsuario = await Usuarios.findOne({
        where: {
          [Op.or]: condicoesOr,
          id_usuario: { [Op.ne]: id_usuario }
        }
      });

      if (existeUsuario) {
        const err = new Error('Nome de usuario ou e-mail ja estao em uso.');
        err.status = 409;
        throw err;
      }
    }

    if (nome) usuario.nome = nome;
    if (nomeCompleto !== undefined) usuario.nomecompleto = nomeCompleto;
    if (email) usuario.email = email;
    if (telefone !== undefined) usuario.telefone = telefone;
    if (senha) {
      const hashSenha = await bcrypt.hash(senha, 10);
      usuario.senha = hashSenha;
    }

    usuario.atualizadoEm = new Date();
    await usuario.save();

    if (usuario.tipo === 'C') {
      await usuario.reload({ include: buildFuncionarioInclude() });
    }

    const payload = await buildUsuarioPayload(usuario);

    return {
      mensagem: 'Usuario atualizado com sucesso.',
      usuario: payload
    };
  },

  async changePassword({ id_usuario, senhaAtual, novaSenha }) {
    const usuario = await Usuarios.findByPk(id_usuario);

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    const senhaConfere = await bcrypt.compare(senhaAtual, usuario.senha);
    if (!senhaConfere) {
      const err = new Error('Senha atual incorreta.');
      err.status = 400;
      throw err;
    }

    const hashSenha = await bcrypt.hash(novaSenha, 10);
    usuario.senha = hashSenha;
    usuario.atualizadoEm = new Date();
    await usuario.save();

    return { mensagem: 'Senha alterada com sucesso.' };
  },

  async getById(id_usuario) {
    const usuario = await Usuarios.findByPk(id_usuario, {
      include: buildFuncionarioInclude()
    });
    return usuario ? buildUsuarioPayload(usuario) : null;
  },

  async updateSituacao(id_usuario, situacao) {
    const valor = (situacao || '').toString().trim().toUpperCase();
    if (!['S', 'N'].includes(valor)) {
      const err = new Error('Situacao invalida. Use S para ativo ou N para inativo.');
      err.status = 400;
      throw err;
    }

    const usuario = await Usuarios.findByPk(id_usuario);
    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    usuario.situacao = valor;
    usuario.atualizadoEm = new Date();
    await usuario.save();

    if (usuario.tipo === 'C') {
      await usuario.reload({ include: buildFuncionarioInclude() });
    }

    return buildUsuarioPayload(usuario);
  }
};
